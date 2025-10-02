import { registerAs } from '@nestjs/config';

export default registerAs('mongodb', () => ({
  uri: process.env.MONGO_URI,
  dbName: process.env.MONGO_DB ?? 'healthapp',
}));
