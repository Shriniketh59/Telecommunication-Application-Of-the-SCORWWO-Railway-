const { z } = require('zod');

const loginSchema = z.object({
  identifier: z
    .string({ required_error: 'Username or email is required' })
    .trim()
    .min(3, 'Username or email is required')
    .max(255),
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required').max(200),
});

const passwordPolicy = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(128)
  .refine((p) => /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p), 'Password needs upper case, lower case and a digit');

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordPolicy,
});

const code = z.string({ required_error: 'Enter the 6-digit code' }).trim().regex(/^\d{6}$/, 'Enter the 6-digit code from your app');

const twoFactorLoginSchema = z.object({ challenge: z.string().min(10).max(1000), code });
const twoFactorCodeSchema = z.object({ code });
const twoFactorDisableSchema = z.object({ password: z.string().min(1, 'Password is required').max(200), code });

module.exports = { loginSchema, changePasswordSchema, passwordPolicy, twoFactorLoginSchema, twoFactorCodeSchema, twoFactorDisableSchema };
