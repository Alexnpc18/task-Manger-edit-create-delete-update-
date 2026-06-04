const express = require('express');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const path = require('path');
const { createUser, findUserByEmail, verifyPassword } = require('./database/conection');

// --- IMPORTACIÓN DE TUS CLASES ---
const { TaskManager } = require('./models/TaskManager'); 

const JWT_SECRET = 'clave_secreta_pagina_node_2024';
const app = express();

// --- CONFIGURACIONES ---
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// --- MIDDLEWARE DE SEGURIDAD ---
const authMiddleware = (req, res, next) => {
    const token = req.cookies.access_token;
    if (!token) return res.redirect('/');
    
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        // Guardamos los datos decodificados (que ahora incluyen 'email')
        req.user = decoded;
        next();
    } catch (err) {
        res.clearCookie('access_token').redirect('/');
    }
};

// --- RUTAS DE ACCESO (LOGIN) ---

app.get('/', (req, res) => {
    if (req.cookies.access_token) return res.redirect('/dashboard');
    const success = req.query.registered === 'ok' ? 'Cuenta creada correctamente. Ahora puedes iniciar sesión.' : null;
    res.render('login', { title: 'Login', error: null, success });
});

app.post('/login', async (req, res) => {
    try {
        const { email, contrasena } = req.body;
        console.log('POST /login recibido - email:', email);

        const userEmail = email ? email.trim() : '';
        const userPass = contrasena ? contrasena.trim() : '';

        const user = await findUserByEmail(userEmail);
        if (user && verifyPassword(userPass, user.contrasena)) {
            const token = jwt.sign({ email: userEmail, nombre: user.nombre }, JWT_SECRET, { expiresIn: '1h' });
            res.cookie('access_token', token, { httpOnly: true, secure: false, sameSite: 'lax' });
            return res.redirect('/dashboard');
        }

        console.log('LOGIN FALLIDO para:', userEmail);
        return res.render('login', { title: 'Login', error: 'Correo o contraseña incorrectos' });

    } catch (error) {
        console.error("ERROR CRÍTICO EN LOGIN:", error);
        res.status(500).send("Error interno del servidor");
    }
});
app.get('/logout', (req, res) => {
    res.clearCookie('access_token').redirect('/');
});

// --- REGISTRO DE USUARIOS ---

app.get('/register', (req, res) => {
    res.render('register', { title: 'Registro', error: null });
});

app.post('/register', async (req, res) => {
    try {
        const { nombre, apellido, email, contrasena } = req.body;
        if (!nombre || !apellido || !email || !contrasena) {
            return res.render('register', { title: 'Registro', error: 'Todos los campos son obligatorios' });
        }
        await createUser(nombre.trim(), apellido.trim(), email.trim(), contrasena);
        res.redirect('/?registered=ok');
    } catch (err) {
        if (err.code === 'SQLITE_CONSTRAINT') {
            return res.render('register', { title: 'Registro', error: 'El correo ya está registrado' });
        }
        console.error("ERROR EN REGISTRO:", err);
        res.status(500).send("Error interno del servidor");
    }
});

// --- RUTAS DEL DASHBOARD (GESTIÓN DE TAREAS) ---

app.get('/dashboard', authMiddleware, (req, res) => {
    const rawData = req.cookies.tasks ? JSON.parse(req.cookies.tasks) : [];
    const manager = new TaskManager(rawData);
    
    res.render('dashboard', { 
        tasks: manager.getTasks(),
        user: req.user // Enviamos el email del usuario a la vista
    });
});

// --- NUEVAS RUTAS PARA EDITAR TAREAS ---

// 1. Ruta para MOSTRAR la vista con el formulario de edición integrado
app.get('/tasks/edit/:id', authMiddleware, (req, res) => {
    const rawData = req.cookies.tasks ? JSON.parse(req.cookies.tasks) : [];
    const manager = new TaskManager(rawData);
    
    // Buscamos la tarea específica por su ID usando el método de tu array
    const task = manager.getTasks().find(t => t.id == req.params.id);
    
    if (!task) {
        return res.redirect('/dashboard'); // Si por algún motivo no existe, volvemos
    }

    // Renderizamos una nueva vista llamada 'edit-task.ejs'
    // Le pasamos la tarea encontrada y los datos del usuario logueado
    res.render('edit-task', { 
        task: task,
        user: req.user 
    });
});

// 2. Ruta para PROCESAR los cambios del formulario (POST)
app.post('/tasks/edit/:id', authMiddleware, (req, res) => {
    const { title, description } = req.body;
    const rawData = req.cookies.tasks ? JSON.parse(req.cookies.tasks) : [];
    
    const manager = new TaskManager(rawData);
    
    manager.edit(req.params.id, title, description); 

    // Guardamos el array modificado de vuelta en la cookie 'tasks'
    res.cookie('tasks', JSON.stringify(manager.getTasks()));
    
    // Redirigimos al usuario de vuelta al panel principal
    res.redirect('/dashboard');
});









app.post('/tasks/add', authMiddleware, (req, res) => {
    const { title, description } = req.body;
    const rawData = req.cookies.tasks ? JSON.parse(req.cookies.tasks) : [];
    
    const manager = new TaskManager(rawData);
    manager.add(title, description); 

    res.cookie('tasks', JSON.stringify(manager.getTasks()));
    res.redirect('/dashboard');
});

app.get('/tasks/toggle/:id', authMiddleware, (req, res) => {
    const rawData = req.cookies.tasks ? JSON.parse(req.cookies.tasks) : [];
    const manager = new TaskManager(rawData);
    
    manager.toggle(req.params.id); 

    res.cookie('tasks', JSON.stringify(manager.getTasks()));
    res.redirect('/dashboard');
});

app.get('/tasks/delete/:id', authMiddleware, (req, res) => {
    const rawData = req.cookies.tasks ? JSON.parse(req.cookies.tasks) : [];
    const manager = new TaskManager(rawData);
    
    manager.delete(req.params.id); 

    res.cookie('tasks', JSON.stringify(manager.getTasks()));
    res.redirect('/dashboard');
});

// // --- INICIO DEL SERVIDOR ---
// const PORT = process.env.PORT || 4000;
// app.listen(PORT, () => {
//     console.log(`Servidor en marcha en: http://localhost:4000`);
// }); 

module.exports = app;