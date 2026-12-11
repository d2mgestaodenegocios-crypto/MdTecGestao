// Versão do sistema, mostrada só no painel geral (administração).
// Formato vAA.BBB.C.D:
//   AA = mudança grande (estrutura, banco, algo que muda o uso)
//   BBB = funcionalidade nova
//   C  = correção de erro
//   D  = ajuste pequeno (texto, visual)
// Ao subir um número, zere os que vêm depois dele. Ex.: v00.002.3.4 + funcionalidade nova = v00.003.0.0
// Atualize a cada publicação e registre a mudança no LEIA-ME.md (Histórico de versões).
export const VERSAO_APP = "v00.000.0.1";
