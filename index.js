require("dotenv").config();

const express = require("express");
const app = express();
const sql = require("mssql")
const connStr = process.env.CONNECTION_STRING;
const jwt = require("jsonwebtoken");

app.use(express.json());

//--------------------------------------------------------------

async function getConexao() {
    await sql.connect(connStr);
}
 getConexao();

 async function execSQLQuery(sqlQuery) {
    const request = new sql.Request();
    const {recordset} = await request.query(sqlQuery);
    return recordset;
 }

function verifyJWT(req, res, next) {
    const token = req.headers['x-access-token'];
    jwt.verify(token, process.env.SECRET, (err, decoded) => {
        if(err) return res.status(401).json({message: 'Token invalido!'}).end();
        req.userId = decoded.id;
        req.role = decoded.autorizacao;
        next();
    })
}

//--------------------------------------------------------------

app.post("/usuarios", verifyJWT, async (req, res, next) => {
    if (req.role !== 'admin') {
        return res.status(403).json({ error: 'Permissão negada!' });
    }
    const id = parseInt(req.body.id);
    const nome = req.body.name.substring(0, 255).replaceAll("'", "");
    const email = req.body.email.substring(0, 150).replaceAll("'", "");
    const senha = req.body.senha.substring(0, 255).replaceAll("'", "");
    const autorizacao = req.body.user_type.substring(0, 10).replaceAll("'", "");
    await execSQLQuery(`INSERT INTO sys_user(id, name, login_email, password, user_type) VALUES('${id}','${nome}','${email}','${senha}','${autorizacao}')`);
    res.status(201).json({message: 'Usuário atualizado com sucesso!'});
})

app.patch("/usuarios/:id", verifyJWT, async (req, res, next) => {
    const id = parseInt(req.params.id);
    if (req.role === 'regular' && req.userId !== id) {
        return res.status(403).json({ error: 'Permissão negada! Você só pode alterar seus próprios dados' });
    }
    const nome = req.body.name.substring(0, 255).replaceAll("'", "");
    const email = req.body.email.substring(0, 150).replaceAll("'", "");
    const senha = req.body.senha.substring(0, 255).replaceAll("'", "");
    const autorizacao = req.body.user_type.substring(0, 10).replaceAll("'", "");
    await execSQLQuery(`UPDATE sys_user WHERE id = '${id}' SET name = '${nome}', login_email = '${email}', password = '${senha}', user_type = '${autorizacao}'`);
    res.status(200).json({message: 'Usuário atualizado com sucesso!'});
})

app.delete("/usuarios/:id", verifyJWT, async (req, res, next) => {
    if (req.role !== 'admin') {
        return res.status(403).json({ error: 'Permissão negada!' });
    }
    await execSQLQuery('DELETE FROM sys_user WHERE id = '+ id);
    res.status(204).json({message: 'Usuário deletado com sucesso!'});
})

app.get("/usuarios", verifyJWT, async (req, res, next) => {
    if (req.role !== 'admin') {
        return res.status(403).json({ error: 'Permissão negada!' });
    }
    const results = await execSQLQuery('SELECT * FROM sys_user');
    res.json(results);
})

app.get("/usuarios/:id", verifyJWT, async (req, res, next) => {
    const id = parseInt(req.params.id);
    if (req.role === 'regular' && req.userId !== id) {
        return res.status(403).json({ error: 'Permissão negada! Você só pode acessar seus próprios dados' });
    }
    const results = await execSQLQuery('SELECT * FROM sys_user WHERE sys_user_id = '+ id);
    res.json(results);
})

//--------------------------------------------------------------

app.get("/aeronaves", async (req, res, next) => {
    const results = await execSQLQuery('SELECT * FROM aircraft');
    res.json(results);
})

app.get("/aeronaves/:id", async (req, res, next) => {
    const id = parseInt(req.params.id);
    const results = await execSQLQuery('SELECT * FROM aircraft WHERE aircraft_id = '+ id);
    res.json(results);
})

app.get("/embarques", async (req, res, next) => {
    const results = await execSQLQuery('SELECT * FROM boarding_pass');
    res.json(results);
})

app.get("/embarques/:id", async (req, res, next) => {
    const id = parseInt(req.params.id);
    const results = await execSQLQuery('SELECT * FROM boarding_pass WHERE boarding_pass_id = '+ id);
    res.json(results);
})

app.get("/voos", async (req, res, next) => {
    const results = await execSQLQuery('SELECT * FROM flight');
    res.json(results);
})

app.get("/voos/:id", async (req, res, next) => {
    const id = parseInt(req.params.id);
    const results = await execSQLQuery('SELECT * FROM flight WHERE flight_id = '+ id);
    res.json(results);
})

app.get("/passageiros", async (req, res, next) => {
    const results = await execSQLQuery('SELECT * FROM passenger');
    res.json(results);
})

app.get("/passageiros/:id", async (req, res, next) => {
    const id = parseInt(req.params.id);
    const results = await execSQLQuery('SELECT * FROM passenger WHERE passenger_id = '+ id);
    res.json(results);
})

app.get("/cartoes_embarques", async (req, res, next) => {
    const results = await execSQLQuery(
        `SELECT
        bp.boarding_pass_id AS boarding_pass_id,
        bp.seat_number AS seat_number,
        bp.issue_time AS issue_time,
        p.first_name AS passenger_first_name,
        p.last_name AS passenger_last_name,
        p.birth_date AS passenger_birth_date,
        p.passport_number AS passenger_passport_number,
        f.flight_number AS flight_number,
        f.departure_airport AS departure_airport,
        f.arrival_airport AS arrival_airport,
        f.departure_time AS departure_time,
        f.arrival_time AS arrival_time,
        a.model AS aircraft_model,
        a.manufacturer AS aircraft_manufacturer,
        a.capacity AS aircraft_capacity
    FROM
        boarding_pass bp
    JOIN
        passenger p ON bp.passenger_id = p.passenger_id
    JOIN
        flight f ON bp.flight_id = f.flight_id
    JOIN
        aircraft a ON f.aircraft_id = a.aircraft_id
    ORDER BY
        bp.boarding_pass_id`
    );
    res.json(results);
})

app.get("/", (req, res, next) => {
    res.json({Message: 'Bem-Vindo!'});
})

app.post("/login", async (req, res, next) => {
    const {usuario, senha} = req.body;
   try {
        const request = new sql.Request();
        request.input("usuario", sql.VarChar, usuario);
        request.input("senha", sql.VarChar, senha)
        const {recordset} = await request.query(
            `SELECT * FROM sys_user
            WHERE login_email = @usuario AND password = @senha`
        );
        if (recordset.length > 0) {
            const user = recordset[0];
            const token = jwt.sign({ id: user.id, email: user.login_email, autorizacao: user.user_type}, process.env.SECRET, {expiresIn: 300});
            res.json({ message: "Login válido!", auth: true, token});
        } else {
            res.status(401).json({message: 'Usuário ou senha incorretos!'});
        }
    } catch (error) {
        res.status(404).json({erro: `${error}`});
    }
    
})

app.get("/logout", function (req, res, next) {
    res.end();
})

app.listen(process.env.PORT, () => {
    console.log("A aplicação está rodando na porta " + process.env.PORT + "!");
});