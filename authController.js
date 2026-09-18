import User from './model.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import catchAsync from './utils/catchAsync.js';
import AppError from './utils/appError.js';
import crypto from 'crypto';
import streamifier from 'streamifier';
import cloudinary from './config/cloudinary.js';
import { publishUserEvent } from './helpers/publishUserEvent.js';

const signToken = (user, id) => {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });
};

const cookieOptions = {
  maxAge: Number(process.env.JWT_COOKIE_EXPIRES_IN || 90) * 24 * 60 * 60 * 1000,
  httpOnly: true,
  secure: true, // Required for HTTPS on Render
  sameSite: 'none', // Required so separate Render frontend/backend domains can share the cookie
};

// If you are in production, secure must be true
if (process.env.NODE_ENV === 'production') {
  cookieOptions.secure = true;
}

export const uploadToCloudinary = (file) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'ecommerce-users',
        resource_type: 'image',
      },
      (err, result) => {
        if (err) {
          reject(err);
        } else {
          resolve(result);
        }
      },
    );
    streamifier.createReadStream(file.buffer).pipe(stream);
  });
};

export const getPublicIdFromUrl = (url) => {
  if (!url) return null;

  try {
    const pathname = new URL(url).pathname;

    const uploadIndex = pathname.indexOf('/upload/');

    if (uploadIndex === -1) {
      return null;
    }

    let publicId = pathname.substring(uploadIndex + 8);

    // Remove transformations if Cloudinary added them
    publicId = publicId.replace(/^v\d+\//, '');

    // Remove file extension
    publicId = publicId.replace(/\.[^/.]+$/, '');

    return publicId;
  } catch (error) {
    return null;
  }
};

export const signup = catchAsync(async (req, res, next) => {
  const { name, email, password, passwordConfirm } = req.body;

  const existingUser = await User.findOne({ email });

  if (existingUser) {
    return next(new AppError('User with this email already exists', 400));
  }

  const userData = {
    name,
    email,
    password,
    passwordConfirm,
  };

  if (req.file) {
    const result = await uploadToCloudinary(req.file);

    const avatar = result.secure_url;
    userData.avatar = avatar;
    userData.avatarPublicId = getPublicIdFromUrl(avatar);
  }

  const user = await User.create(userData);

  const token = signToken(user);

  res.cookie('my_auth_token', token, cookieOptions);

  publishUserEvent('auth.welcome', user);

  res.status(201).json({
    status: 'success',
    token,
    data: {
      user,
    },
  });
});

export const login = catchAsync(async (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return next(new AppError('Please provide email and password', 400));
  }

  const user = await User.findOne({ email }).select('+password +active');

  if (!user || !(await user.correctPassword(password, user.password))) {
    return next(new AppError('Incorrect email or password', 401));
  }

  if (!user.active) {
    return next(new AppError('This account is no longer active', 401));
  }

  const token = signToken(user);

  res.cookie('my_auth_token', token, cookieOptions);

  res.status(200).json({
    status: 'success',
    token,
    data: {
      user,
    },
  });
});

export const logout = (req, res) => {
  res.cookie('my_auth_token', 'loggedout', {
    expires: new Date(Date.now() + 10 * 1000), // Expires in 10 seconds
    httpOnly: true,
  });

  res.status(200).json({
    status: 'success',
  });
};

export const getMe = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id);

  if (!user) {
    return next(new AppError('User not found', 404));
  }

  res.status(200).json({
    status: 'success',
    data: {
      user,
    },
  });
});

export const updateMe = catchAsync(async (req, res, next) => {
  // -----------------------------------------
  // GET CURRENT USER
  // -----------------------------------------

  const user = await User.findById(req.user.id);

  if (!user) {
    return next(new AppError('User not found', 404));
  }

  // -----------------------------------------
  // UPDATE AVATAR
  // -----------------------------------------

  if (req.file) {
    // Upload new avatar FIRST
    const result = await uploadToCloudinary(req.file);

    const newAvatar = result.secure_url;

    // Delete old avatar AFTER successful upload
    if (user.avatar) {
      const oldPublicId = getPublicIdFromUrl(user.avatar);

      if (oldPublicId) {
        await cloudinary.uploader.destroy(oldPublicId);
      }
    }

    req.body.avatar = newAvatar;
  }

  // -----------------------------------------
  // ONLY ALLOW THESE FIELDS
  // -----------------------------------------

  const allowedFields = ['name', 'email', 'avatar'];

  const updateData = {};

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      updateData[field] = req.body[field];
    }
  });

  // -----------------------------------------
  // UPDATE USER
  // -----------------------------------------

  const updatedUser = await User.findByIdAndUpdate(req.user.id, updateData, {
    returnDocument: 'after',
    runValidators: true,
  });

  res.status(200).json({
    status: 'success',
    data: {
      user: updatedUser,
    },
  });
});

export const deleteMe = catchAsync(async (req, res, next) => {
  await User.findByIdAndUpdate(
    req.user._id,
    {
      active: false,
    },
    {
      runValidators: true,
    },
  ).lean();

  res.status(204).send();
});

export const forgotPassword = catchAsync(async (req, res, next) => {
  const { email } = req.body;

  const user = await User.findOne({ email });

  if (!user) {
    return next(new AppError('There is no user with this email address', 404));
  }

  const resetToken = crypto.randomBytes(32).toString('hex');

  const resetURL = `${process.env.FRONTEND_URL}/auth/reset-password/${resetToken}`;

  user.passwordResetToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');

  user.passwordResetExpires = Date.now() + 10 * 60 * 1000;

  await user.save({
    validateBeforeSave: false,
  });

  publishUserEvent('password.forgot', {
    user: user._id,
    name: user.name,
    email: user.email,
    resetURL,
  });

  res.status(200).json({
    status: 'success',
    message: 'Password reset token generated',
    resetToken,
  });
});

export const resetPassword = catchAsync(async (req, res, next) => {
  const hashedToken = crypto
    .createHash('sha256')
    .update(req.params.token)
    .digest('hex');

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: {
      $gt: Date.now(),
    },
  }).select('+passwordResetToken +passwordResetExpires');

  if (!user) {
    return next(new AppError('Token is invalid or has expired', 400));
  }

  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;

  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;

  await user.save();

  publishUserEvent('password.reset', {
    user: user._id,
    name: user.name,
    email: user.email,
  });

  res.status(200).json({
    status: 'success',
    message: 'Password reset successfully',
    data: {
      user,
    },
  });
});

export const updatePassword = catchAsync(async (req, res, next) => {
  const { currentPassword, newPassword, passwordConfirm } = req.body;

  // 1. Make sure all fields were provided
  if (!currentPassword || !newPassword || !passwordConfirm) {
    return next(
      new AppError(
        'Current password, new password and password confirmation are required',
        400,
      ),
    );
  }

  // 2. Get the logged-in user and include the password
  const user = await User.findById(req.user.id).select('+password');

  if (!user) {
    return next(new AppError('User not found', 404));
  }

  // 3. Check the current password
  const correctPassword = await user.correctPassword(
    currentPassword,
    user.password,
  );

  if (!correctPassword) {
    return next(new AppError('Current password is incorrect', 401));
  }

  // 4. Check that the new passwords match
  if (newPassword !== passwordConfirm) {
    return next(new AppError('New passwords do not match', 400));
  }

  // 5. Update the password
  user.password = newPassword;
  user.passwordConfirm = passwordConfirm;

  // IMPORTANT:
  // Use save(), not findByIdAndUpdate().
  // This allows your password hashing pre-save hook to run.
  await user.save();

  res.status(200).json({
    status: 'success',
    message: 'Password updated successfully',
  });
});
