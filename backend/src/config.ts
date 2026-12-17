import { z } from 'zod';

const env = z
  .object({
    SUPABASE_URL: z.url(),
    SUPABASE_PUBLISHABLE_KEY: z.string().min(10),
    SUPABASE_SECRET_KEY: z.string().min(10),
    PORT: z.coerce.number().default(3000),
    APP_TIMEZONE: z.string().default('Africa/Cairo'),
    DASHBOARD_URL: z.url().default('http://localhost:5173'),
  })
  .parse(process.env);

export default env;
