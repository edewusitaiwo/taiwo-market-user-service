import dotenv from 'dotenv';
dotenv.config();

import User from '../model.js';
import connectDB from './db.js';
import users from './users.json' with { type: 'json' };

const importsData = async () => {
  try {
    await connectDB();

    await User.deleteMany();

    await User.create(users);

    console.log('Users successfully loaded into database');

    process.exit();
  } catch (error) {
    console.error(error);

    process.exit(1);
  }
};

const deleteData = async () => {
  try {
    await connectDB();

    await User.deleteMany();

    console.log('Users successfully deleted');

    process.exit();
  } catch (error) {
    console.error(error);

    process.exit(1);
  }
};

if (process.argv[2] === '--import') {
  importsData();
} else if (process.argv[2] === '--delete') {
  deleteData();
}
