const mysql = require('mysql2/promise');
async function main() {
    let connection;
    try {
        connection = await mysql.createConnection({
            host: process.env.GAMEZONE_DB_HOST || 'db',
            port: Number(process.env.GAMEZONE_DB_PORT || 3306),
            user: process.env.GAMEZONE_DB_USER || 'gamezone',
            password: process.env.GAMEZONE_DB_PASSWORD,
            database: process.env.GAMEZONE_DB_NAME || 'gamezone_db'
        });
        const [rows] = await connection.query('SHOW TABLES');
        console.log('CONEXION EXITOSA');
        console.table(rows);
    } catch (error) {
        console.error(error.code, error.message);
        process.exitCode = 1;
    } finally {
        if (connection) await connection.end();
    }
}
main();
