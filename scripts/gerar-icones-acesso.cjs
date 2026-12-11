/* eslint-disable @typescript-eslint/no-require-imports */
const sharp = require("sharp");
const path = require("path");

async function gerar() {
  const pasta = path.join(process.cwd(), "public");
  for (const tamanho of [192, 512]) {
    const marca = await sharp(path.join(pasta, "icon-512.png")).resize(tamanho, tamanho).png().toBuffer();
    const marcaAzul = await sharp({ create: { width: tamanho, height: tamanho, channels: 4, background: "#07165b" } }).composite([{ input: marca, blend: "dest-in" }]).png().toBuffer();
    for (const [nome, fundo, imagem] of [["empresa", "#1745d3", marca], ["vip", "#ffffff", marcaAzul]]) {
      await sharp({ create: { width: tamanho, height: tamanho, channels: 4, background: fundo } })
        .composite([{ input: imagem }]).png().toFile(path.join(pasta, `icone-${nome}-${tamanho}.png`));
    }
  }
}

gerar().catch((erro) => { console.error(erro); process.exitCode = 1; });
