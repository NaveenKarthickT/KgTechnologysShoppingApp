import mysql from "mysql2";

import dotenv from "dotenv";


dotenv.config();

const connectionUrl =
    process.env.DB_URL ||
    process.env.DATABASE_URL ||
    process.env.MYSQL_PUBLIC_URL ||
    process.env.MYSQL_URL;

const dbHost = process.env.DB_HOST || process.env.MYSQLHOST || process.env.MYSQL_HOST;
const dbUser = process.env.DB_USER || process.env.MYSQLUSER || process.env.MYSQL_USER;
const dbPassword = process.env.DB_PASSWORD || process.env.MYSQLPASSWORD || process.env.MYSQL_ROOT_PASSWORD;
const dbName = process.env.DB_NAME || process.env.MYSQLDATABASE || process.env.MYSQL_DATABASE;
const dbPort = Number(process.env.DB_PORT || process.env.MYSQLPORT || process.env.MYSQL_PORT) || 3306;

export const dbMeta = connectionUrl
    ? { mode: "url", host: "url-provided", port: dbPort, database: dbName || "from-url" }
    : { mode: "params", host: dbHost || "UNSET (defaulting to localhost)", port: dbPort, database: dbName || "UNSET" };

const db = connectionUrl
    ? mysql.createPool(connectionUrl)
    : mysql.createPool({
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
            `Database connection failed (${dbMeta.host}:${dbMeta.port}/${dbMeta.database}):`,
            err.code || err.message || err
        );
    } else {
        console.log(`MySQL connected successfully (${dbMeta.host}:${dbMeta.port}/${dbMeta.database})`);
        connection.release();
    }
});

export default db;