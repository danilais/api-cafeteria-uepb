const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const grupo = 'Cafeteria_pb';

const caminhoBebidas = path.join(__dirname, 'data', 'bebidas.json');
const caminhoUsuarios = path.join(__dirname, 'data', 'usuarios.json');


const lerJson = (caminhoArquivo, padrao = []) => {
  if (!fs.existsSync(caminhoArquivo)) {
    fs.mkdirSync(path.dirname(caminhoArquivo), { recursive: true });
    fs.writeFileSync(caminhoArquivo, JSON.stringify(padrao, null, 2));
  }
  return JSON.parse(fs.readFileSync(caminhoArquivo, 'utf8'));
};


app.use((req, res, next) => {
  const horario = new Date().toISOString();
  console.log(`[${grupo}] ${horario} | ${req.method} ${req.originalUrl}`);
  next();
});

app.use(cors());
app.use(express.json());


const verificarArquivo = (req, res, next) => {
  if (!fs.existsSync(caminhoBebidas)) {
    return res.status(500).json({ erro: 'Arquivo bebidas.json não encontrado no disco.' });
  }
  next();
};

const validarId = (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ erro: 'ID deve ser um número inteiro maior que zero.' });
  }
  req.idNumerico = id;
  next();
};

const validarBebida = (req, res, next) => {
  const { nome, preco } = req.body;
  if (!nome || String(nome).trim() === '') {
    return res.status(400).json({ erro: 'Nome da bebida é obrigatório.' });
  }
  if (typeof preco !== 'number' || Number.isNaN(preco) || preco <= 0) {
    return res.status(400).json({ erro: 'Preço deve ser um número maior que zero.' });
  }
  next();
};

const validarTemperatura = (req, res, next) => {
  const { temperatura, tamanhoMl } = req.body;
  const permitidas = ['quente', 'gelado'];

  if (!permitidas.includes(temperatura)) {
    return res.status(400).json({ erro: 'Temperatura deve ser "quente" ou "gelado".' });
  }
  if (typeof tamanhoMl !== 'number' || Number.isNaN(tamanhoMl) || tamanhoMl <= 0) {
    return res.status(400).json({ erro: 'tamanhoMl deve ser um número maior que zero.' });
  }
  next();
};


const validarUsuario = (req, res, next) => {
  const { nome, email, senha } = req.body;
  if (!nome || String(nome).trim() === '' || !email || !senha) {
    return res.status(400).json({ erro: 'Nome, email e senha são obrigatórios.' });
  }
  if (!String(email).includes('@')) {
    return res.status(400).json({ erro: 'E-mail inválido: deve conter "@".' });
  }
  next();
};

const validarLogin = (req, res, next) => {
  const { email, senha } = req.body;
  if (!email || !senha) {
    return res.status(400).json({ erro: 'E-mail e senha são obrigatórios.' });
  }
  next();
};


app.get('/bebidas', verificarArquivo, (req, res) => {
  const dados = lerJson(caminhoBebidas, []);
  res.status(200).json(dados);
});

app.get('/bebidas/:id', verificarArquivo, validarId, (req, res) => {
  const dados = lerJson(caminhoBebidas, []);
  const bebida = dados.find((b) => b.id === req.idNumerico);
  if (!bebida) {
    return res.status(404).json({ erro: 'Bebida não encontrada.' });
  }
  res.status(200).json(bebida);
});

app.post('/bebidas', verificarArquivo, validarBebida, validarTemperatura, (req, res) => {
  const dados = lerJson(caminhoBebidas, []);
  const novaBebida = {
    id: dados.length > 0 ? Math.max(...dados.map((b) => b.id)) + 1 : 1,
    nome: req.body.nome.trim(),
    preco: req.body.preco,
    tamanhoMl: req.body.tamanhoMl,
    temperatura: req.body.temperatura
  };
  dados.push(novaBebida);
  fs.writeFileSync(caminhoBebidas, JSON.stringify(dados, null, 2));
  res.status(201).json(novaBebida);
});

app.put('/bebidas/:id', verificarArquivo, validarId, validarBebida, validarTemperatura, (req, res) => {
  const dados = lerJson(caminhoBebidas, []);
  const indice = dados.findIndex((b) => b.id === req.idNumerico);
  if (indice === -1) {
    return res.status(404).json({ erro: 'Bebida não encontrada.' });
  }

  dados[indice] = {
    id: req.idNumerico,
    nome: req.body.nome.trim(),
    preco: req.body.preco,
    tamanhoMl: req.body.tamanhoMl,
    temperatura: req.body.temperatura
  };

  fs.writeFileSync(caminhoBebidas, JSON.stringify(dados, null, 2));
  res.status(200).json(dados[indice]);
});

app.delete('/bebidas/:id', verificarArquivo, validarId, (req, res) => {
  const dados = lerJson(caminhoBebidas, []);
  const indice = dados.findIndex((b) => b.id === req.idNumerico);
  if (indice === -1) {
    return res.status(404).json({ erro: 'Bebida não encontrada.' });
  }

  dados.splice(indice, 1);
  fs.writeFileSync(caminhoBebidas, JSON.stringify(dados, null, 2));
  res.status(204).send();
});


app.post('/usuarios', validarUsuario, (req, res) => {
  const { nome, email, senha } = req.body;
  const emailNormalizado = String(email).trim().toLowerCase();
  const usuarios = lerJson(caminhoUsuarios, []);

  const jaExiste = usuarios.some((u) => String(u.email).toLowerCase() === emailNormalizado);
  if (jaExiste) {
    return res.status(409).json({ erro: 'E-mail já cadastrado.' });
  }

  const novoUsuario = {
    id: usuarios.length > 0 ? Math.max(...usuarios.map((u) => u.id)) + 1 : 1,
    nome: String(nome).trim(),
    email: emailNormalizado,
    senha: String(senha)
  };

  usuarios.push(novoUsuario);
  fs.writeFileSync(caminhoUsuarios, JSON.stringify(usuarios, null, 2));
  res.status(201).json({ id: novoUsuario.id, nome: novoUsuario.nome, email: novoUsuario.email });
});

app.post('/login', validarLogin, (req, res) => {
  const emailNormalizado = String(req.body.email).trim().toLowerCase();
  const senha = String(req.body.senha);
  const usuarios = lerJson(caminhoUsuarios, []);

  const usuario = usuarios.find(
    (u) => String(u.email).toLowerCase() === emailNormalizado && u.senha === senha
  );

  if (!usuario) {
    return res.status(401).json({ erro: 'E-mail ou senha inválidos.' });
  }

  res.status(200).json({
    mensagem: 'Login realizado com sucesso!',
    usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email }
  });
});

app.listen(PORT, () => {
  console.log(`[${grupo}] Servidor rodando em http://localhost:${PORT}`);
});