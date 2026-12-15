'use strict';

// Retratos das personagens: UMA imagem por Ficha, guardada em <pasta>/<mesa>/<ficha>.<ext>.
// A Ficha só guarda a referência (versão); o arquivo nunca entra no JSON da Ficha.
const fs = require('fs');
const path = require('path');

const MAX_BYTES = 1536 * 1024; // o app já reduz para ~360×640; isto é só a rede de segurança do servidor
const EXTENSOES = Object.freeze({ 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' });
const MIME_DA_EXT = Object.freeze({ '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' });

// Confere o conteúdo do arquivo (não confia no tipo informado pelo navegador).
function mimeDoConteudo(b) {
  if (!Buffer.isBuffer(b) || b.length < 12) return null;
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

function criarRetratos({ pasta }) {
  const raiz = path.resolve(pasta);
  function dirMesa(mesaId) {
    if (!/^[a-f0-9]{12}$/i.test(String(mesaId))) throw new Error('Mesa inválida.');
    return path.join(raiz, mesaId);
  }
  function nomeBase(fichaId) {
    if (!/^[a-f0-9]{16}$/i.test(String(fichaId))) throw new Error('Ficha inválida.');
    return String(fichaId).toLowerCase();
  }
  function apagar(mesaId, fichaId) {
    try {
      const dir = dirMesa(mesaId); const base = nomeBase(fichaId);
      for (const ext of Object.keys(MIME_DA_EXT)) fs.rmSync(path.join(dir, base + ext), { force: true });
    } catch { /* nada a apagar */ }
  }
  function salvar(mesaId, fichaId, mimeInformado, buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length < 1) return { ok: false, status: 400, erro: 'A imagem está vazia.' };
    if (buffer.length > MAX_BYTES) return { ok: false, status: 413, erro: 'A imagem é grande demais (máximo 1,5 MB depois da redução).' };
    const mime = mimeDoConteudo(buffer);
    if (!mime || mime !== String(mimeInformado || '').toLowerCase().split(';')[0].trim()) {
      return { ok: false, status: 415, erro: 'Use uma imagem PNG, JPG ou WebP.' };
    }
    try {
      const dir = dirMesa(mesaId); const base = nomeBase(fichaId);
      fs.mkdirSync(dir, { recursive: true });
      apagar(mesaId, fichaId); // troca: some a imagem anterior (inclusive de outro formato)
      fs.writeFileSync(path.join(dir, base + EXTENSOES[mime]), buffer);
    } catch { return { ok: false, status: 500, erro: 'Não foi possível guardar a imagem.' }; }
    return { ok: true, mime, tamanho: buffer.length };
  }
  function ler(mesaId, fichaId) {
    try {
      const dir = dirMesa(mesaId); const base = nomeBase(fichaId);
      for (const [ext, mime] of Object.entries(MIME_DA_EXT)) {
        try { return { dados: fs.readFileSync(path.join(dir, base + ext)), mime }; } catch { /* tenta o próximo formato */ }
      }
    } catch { /* ids inválidos */ }
    return null;
  }
  function copiar(mesaId, deId, paraId) {
    const o = ler(mesaId, deId);
    if (!o) return null;
    const r = salvar(mesaId, paraId, o.mime, o.dados);
    return r.ok ? { mime: o.mime } : null;
  }
  function apagarMesa(mesaId) {
    try { fs.rmSync(dirMesa(mesaId), { recursive: true, force: true }); } catch { /* já não existe */ }
  }
  return { salvar, ler, copiar, apagar, apagarMesa, MAX_BYTES };
}

module.exports = { criarRetratos, MAX_BYTES };
