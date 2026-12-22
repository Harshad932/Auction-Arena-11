import bcrypt from 'bcryptjs';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/AppError.js';

const BCRYPT_SALT_ROUNDS = 12;

function duplicateAccountError(target) {
  const targetText = Array.isArray(target) ? target.join(' ').toLowerCase() : String(target ?? '').toLowerCase();
  const details = [];

  if (targetText.includes('username')) {
    details.push({
      field: 'username',
      message: 'This username is already taken. Please choose another.',
    });
  }
  if (targetText.includes('email')) {
    details.push({
      field: 'email',
      message: 'An account with this email address already exists.',
    });
  }
  if (details.length === 0) {
    details.push(
      { field: 'username', message: 'This username is already taken. Please choose another.' },
      { field: 'email', message: 'An account with this email address already exists.' }
    );
  }

  const message =
    details.length === 1
      ? details[0].message
      : 'Username and email address are already registered.';

  return new AppError(409, message, 'DUPLICATE_ACCOUNT', details);
}

export async function registerUser({ fullName, username, email, password }) {
  const existingUsers = await prisma.user.findMany({
    where: {
      OR: [
        { username: { equals: username, mode: 'insensitive' } },
        { email: { equals: email, mode: 'insensitive' } },
      ],
    },
    select: {
      username: true,
      email: true,
    },
  });

  if (existingUsers.length > 0) {
    const details = [];
    const usernameTaken = existingUsers.some(
      (u) => u.username.toLowerCase() === username.toLowerCase()
    );
    const emailTaken = existingUsers.some(
      (u) => u.email.toLowerCase() === email.toLowerCase()
    );

    if (usernameTaken) {
      details.push({
        field: 'username',
        message: 'This username is already taken. Please choose another.',
      });
    }
    if (emailTaken) {
      details.push({
        field: 'email',
        message: 'An account with this email address already exists.',
      });
    }

    const message =
      details.length === 1
        ? details[0].message
        : 'Username and email address are already registered.';

    throw new AppError(409, message, 'DUPLICATE_ACCOUNT', details);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  let user;
  try {
    user = await prisma.user.create({
      data: {
        fullName,
        username,
        email,
        passwordHash,
        accountStatus: 'ACTIVE',
      },
      select: {
        id: true,
        fullName: true,
        username: true,
        email: true,
        accountStatus: true,
        createdAt: true,
      },
    });
  } catch (error) {
    if (error.code === 'P2002') {
      throw duplicateAccountError(error.meta?.target);
    }
    throw error;
  }

  return user;
}
