import mysql from "mysql2";

import dotenv from "dotenv";


dotenv.config();

const dbHost = process.env.DB_HOST || process.env.MYSQLHOST || process.env.MYSQL_HOST;
const dbUser = process.env.DB_USER || process.env.MYSQLUSER || process.env.MYSQL_USER;
const dbPassword = process.env.DB_PASSWORD || process.env.MYSQLPASSWORD || process.env.MYSQL_ROOT_PASSWORD;
const dbName = process.env.DB_NAME || process.env.MYSQLDATABASE || process.env.MYSQL_DATABASE;
const dbPort = Number(process.env.DB_PORT || process.env.MYSQLPORT || process.env.MYSQL_PORT) || 3306;

const db = mysql.createPool({
    host: dbHost,
    user: dbUser,
    password: dbPassword,
    database: dbName,
    port: dbPort,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0
});

db.getConnection((err, connection) => {
    if (err) {
        console.log(
            `Database connection failed (${dbHost || "no-host"}:${dbPort}/${dbName || "no-db"}):`,
            err.code || err.message || err
        );
    } else {
        console.log(`MySQL connected successfully (${dbHost}:${dbPort}/${dbName})`);
        connection.release();
    }
});

export default db;