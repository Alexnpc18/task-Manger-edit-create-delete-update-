const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const crypto = require('crypto');

const dbPath = path.join(__dirname, 'usuarios.db');

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error al conectar a SQLite:', err.message);
    } else {
        console.log('Conectado con éxito a la base de datos SQLite (usuarios.db).');
    }
});

function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
    const [salt, hash] = stored.split(':');
    const verify = crypto.scryptSync(password, salt, 64).toString('hex');
    return hash === verify;
}

function createUser(nombre, apellido, correo, contrasena) {
    return new Promise((resolve, reject) => {
        const hashed = hashPassword(contrasena);
        db.run(
            'INSERT INTO usuarios (nombre, apellido, correo, contrasena) VALUES (?, ?, ?, ?)',
            [nombre, apellido, correo, hashed],
            function (err) {
                if (err) reject(err);
                else resolve({ id: this.lastID, nombre, apellido, correo });
            }
        );
    });
}

function findUserByEmail(correo) {
    return new Promise((resolve, reject) => {
        db.get('SELECT * FROM usuarios WHERE correo = ?', [correo], (err, row) => {
            if (err) reject(err);
            else resolve(row || null);
        });
    });
}

db.serialize(() => {
    db.run(`
        CREATE TABLE IF NOT EXISTS usuarios (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            apellido TEXT NOT NULL,
            correo TEXT UNIQUE NOT NULL,
            contrasena TEXT NOT NULL,
            foto_perfil TEXT
        )
    `, (err) => {
        if (err) {
            console.error('Error al crear la tabla de usuarios:', err.message);
        } else {
            console.log('Tabla de usuarios verificada/creada correctamente.');
        }
    });
});

module.exports = { db, createUser, findUserByEmail, verifyPassword };
