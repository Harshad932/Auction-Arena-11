import { validateRegisterInput } from './auth.validation.js';
import { registerUser } from './auth.service.js';

export async function registerController(req, res, next) {
  try {
    const validatedData = validateRegisterInput(req.body);
    const user = await registerUser(validatedData);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: {
        user,
      },
    });
  } catch (err) {
    return next(err);
  }
}
