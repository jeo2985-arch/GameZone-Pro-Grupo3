'use strict';
const mysql = require('mysql2/promise');
const columns = {
  recovery_requested_at: 'DATETIME NULL',
  recovery_token_hash: 'CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL',
  recovery_expires_at: 'DATETIME NULL'
};
async function main() {
  const db = await mysql.createConnection({host:process.env.GAMEZONE_DB_HOST || 'db',port:Number(process.env.GAMEZONE_DB_PORT || 3306),user:process.env.GAMEZONE_DB_USER || 'gamezone',password:process.env.GAMEZONE_DB_PASSWORD,database:process.env.GAMEZONE_DB_NAME || 'gamezone_db'});
  try {
    const [rows] = await db.query('SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?',['usuarios']);
    if (!rows.length) throw new Error('No existe la tabla usuarios');
    const existing = new Set(rows.map(r=>r.COLUMN_NAME));
    const missing = Object.entries(columns).filter(([name])=>!existing.has(name));
    if (missing.length) await db.query('ALTER TABLE usuarios '+missing.map(([name,type])=>'ADD COLUMN `'+name+'` '+type).join(', '));
    console.log('Migración de recuperación: '+(missing.length ? missing.length+' columnas añadidas' : 'ya aplicada'));
  } finally { await db.end(); }
}
main().catch(err=>{console.error('Migración fallida:',err.message);process.exitCode=1;});
