import { doc, getFirestore } from "firebase/firestore";
import app from "../../firebase/config";

export const referenciaPadraoAlexandre = doc(getFirestore(app), "acessos_teste", "alexandre");

export async function calcularPadrao(padrao: number[], salt: string) {
  const encoder = new TextEncoder();
  const chave = await crypto.subtle.importKey("raw", encoder.encode(padrao.join(",")), "PBKDF2", false, ["deriveBits"]);
  const resultado = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: encoder.encode(salt), iterations: 210000, hash: "SHA-256" }, chave, 256);
  return Array.from(new Uint8Array(resultado), (b) => b.toString(16).padStart(2, "0")).join("");
}
