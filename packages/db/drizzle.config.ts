import {defineConfig} from 'drizzle-kit';
import {z} from 'zod';

const databaseUrl = process.env.DATABASE_URL;

// Drizzle Kit requires a default export. Generation does not require credentials.
export default defineConfig({
	dialect: 'postgresql',
	schema: './src/schema/index.ts',
	out: './drizzle',
	...(databaseUrl ? {dbCredentials: {url: z.url().parse(databaseUrl)}} : {})
});
