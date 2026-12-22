import pg from 'pg';
import config from './config.js';

// DATE columns (birth dates) stay 'YYYY-MM-DD' strings. The driver's default is a Date at local midnight, which
// turns into the previous day in UTC whenever the server runs east of Greenwich.
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);

const pool = new pg.Pool({ connectionString: config.db });

export const query = (text, params) => pool.query(text, params);
export default pool;
