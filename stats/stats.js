import catchAsync from '../utils/catchAsync.js';

import User from '../model.js';

export const getUserDashboardStats = catchAsync(async (req, res, next) => {
  const now = new Date();

  // -----------------------------------------
  // DATE RANGES
  // -----------------------------------------

  // Start of this year
  const currentYearStart = new Date(now.getFullYear(), 0, 1);

  // Start of last year
  const previousYearStart = new Date(now.getFullYear() - 1, 0, 1);

  // Same date last year
  const previousYearSameDate = new Date(
    now.getFullYear() - 1,
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999,
  );

  // -----------------------------------------
  // USER STATS
  // -----------------------------------------

  const [stats] = await User.aggregate([
    {
      $group: {
        _id: null,

        totalUsers: {
          $sum: 1,
        },

        totalCustomers: {
          $sum: {
            $cond: [{ $eq: ['$role', 'customer'] }, 1, 0],
          },
        },

        totalAdmin: {
          $sum: {
            $cond: [{ $eq: ['$role', 'admin'] }, 1, 0],
          },
        },

        verifiedUsers: {
          $sum: {
            $cond: [{ $eq: ['$isVerified', true] }, 1, 0],
          },
        },

        unverifiedUsers: {
          $sum: {
            $cond: [{ $eq: ['$isVerified', false] }, 1, 0],
          },
        },

        activeUsers: {
          $sum: {
            $cond: [{ $eq: ['$active', true] }, 1, 0],
          },
        },

        inactiveUsers: {
          $sum: {
            $cond: [{ $eq: ['$active', false] }, 1, 0],
          },
        },
      },
    },
  ]);

  // -----------------------------------------
  // NEW USERS THIS MONTH
  // -----------------------------------------

  const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const newUsersThisMonth = await User.countDocuments({
    createdAt: {
      $gte: currentMonthStart,
      $lte: now,
    },
  });

  // -----------------------------------------
  // USERS THIS YEAR
  // -----------------------------------------

  const usersThisYear = await User.countDocuments({
    createdAt: {
      $gte: currentYearStart,
      $lte: now,
    },
  });

  // -----------------------------------------
  // USERS LAST YEAR
  // SAME PERIOD
  // -----------------------------------------

  const usersLastYear = await User.countDocuments({
    createdAt: {
      $gte: previousYearStart,
      $lte: previousYearSameDate,
    },
  });

  // -----------------------------------------
  // USER GROWTH
  // -----------------------------------------

  let userGrowth = 0;

  if (usersLastYear > 0) {
    userGrowth = ((usersThisYear - usersLastYear) / usersLastYear) * 100;
  }

  // -----------------------------------------
  // RECENT USERS
  // -----------------------------------------

  // -----------------------------------------
  // RESPONSE
  // -----------------------------------------

  res.status(200).json({
    status: 'success',

    data: {
      stats: {
        totalUsers: stats?.totalUsers || 0,
        totalCustomers: stats?.totalCustomers || 0,
        totalAdmin: stats?.totalAdmin || 0,
        verifiedUsers: stats?.verifiedUsers || 0,
        unverifiedUsers: stats?.unverifiedUsers || 0,
        activeUsers: stats?.activeUsers || 0,
        inactiveUsers: stats?.inactiveUsers || 0,

        newUsersThisMonth,

        // Useful for the dashboard
        usersThisYear,
        usersLastYear,

        // Percentage increase/decrease
        userGrowth: Number(userGrowth.toFixed(1)),
      },
    },
  });
});

export const getMonthlyUsers = catchAsync(async (req, res) => {
  const currentYear = new Date().getFullYear();

  const monthlyUsers = await User.aggregate([
    {
      $match: {
        createdAt: {
          $gte: new Date(`${currentYear}-01-01`),
          $lt: new Date(`${currentYear + 1}-01-01`),
        },
      },
    },
    {
      $group: {
        _id: {
          $month: {
            date: '$createdAt',
          },
        },
        users: {
          $sum: 1,
        },
      },
    },
    {
      $sort: {
        _id: 1,
      },
    },
  ]);

  const months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  const formattedUsers = months.map((month, index) => {
    const found = monthlyUsers.find((m) => m._id === index + 1);

    return {
      month,
      users: found?.users || 0,
    };
  });

  res.status(200).json({
    status: 'success',
    results: formattedUsers.length,
    data: {
      formattedUsers,
    },
  });
});
