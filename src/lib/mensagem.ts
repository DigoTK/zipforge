// Preserve paths, filenames and unrecognized diagnostics from the native layer.
const prefixos: [string, string][] = [
  ["Önbellek dizini bulunamadı", "Pasta de cache não encontrada"],
  ["Arşiv motoru kopyalanamadı", "Não foi possível copiar o mecanismo de compactação"],
  ["Arşiv motoru bulunamadı (7z.exe). Uygulamayı yeniden kurun.", "7z.exe não encontrado. Reinstale o ZipForge."],
  ["Arşiv açılamadı", "Não foi possível abrir o arquivo"],
  ["Arşiv içeriği okunamadı", "Não foi possível ler o conteúdo do arquivo"],
  ["7z hata kodu", "Código de erro do 7-Zip"],
  ["İşlem başarısız oldu", "Falha na operação"],
  ["7z çalıştırılamadı", "Não foi possível executar o 7-Zip"],
  ["7z başlatılamadı", "Não foi possível iniciar o 7-Zip"],
  ["7z çıktısı alınamadı", "Não foi possível ler a resposta do 7-Zip"],
  ["İptal edildi", "Operação cancelada"],
  ["Kaynak seçilmedi", "Selecione arquivos ou pastas para compactar"],
  ["Geçici klasör oluşturulamadı", "Não foi possível criar a pasta temporária"],
  ["Wrong password", "Senha incorreta"],
  ["Data Error in encrypted file. Wrong password?", "Erro nos dados criptografados. Confira a senha."],
  ["CRC Failed in encrypted file. Wrong password?", "Falha na verificação CRC. Confira a senha."],
  ["CRC Failed", "Falha na verificação CRC"],
  ["Data Error", "Erro nos dados"],
  ["Headers Error", "Erro no cabeçalho"],
  ["Unexpected end of data", "Fim inesperado dos dados"],
  ["Is not archive", "Formato de arquivo inválido"],
  ["Unsupported Method", "Método de compactação incompatível"],
  ["Can not open the file as archive", "Não foi possível abrir o arquivo compactado"],
  ["Cannot open the file as archive", "Não foi possível abrir o arquivo compactado"],
  ["Can not open file", "Não foi possível abrir o arquivo"],
  ["Cannot open file", "Não foi possível abrir o arquivo"],
  ["Can not open output file", "Não foi possível abrir o arquivo de destino"],
  ["The system cannot find the file specified.", "O sistema não encontrou o arquivo especificado."],
  ["Access is denied.", "Acesso negado."],
  ["There is not enough space on the disk.", "Não há espaço suficiente no disco."],
];

function traduzirLinha(line: string): string {
  const msg = line.trim();
  if (msg === "ENCRYPTED") return "Senha incorreta ou arquivo criptografado.";
  if (msg.startsWith("Arşiv açılamadı: ")) {
    const detail = msg.slice("Arşiv açılamadı: ".length);
    const title = "Não foi possível abrir o arquivo";
    if (detail === "Arşiv açılamadı" || detail === "Is not archive") return title + ". Verifique o formato do arquivo.";
    if (/^(?:ERROR:\s*)?Can(?:not| not) open the file as .*archive/i.test(detail)) return title + ". Verifique o formato do arquivo.";
    return title + ": " + traduzirLinha(detail);
  }
  const error = /^ERROR:\s*/i.test(msg);
  const text = msg.replace(/^ERROR:\s*/i, "");
  const pair = prefixos.find(([p]) => text === p || text.startsWith(p + ":") || text.startsWith(p + " "));
  return (error ? "Erro: " : "") + (pair ? pair[1] + text.slice(pair[0].length) : text);
}

export function mensagem(msg: string): string {
  return msg.split("\n").map(traduzirLinha).join("\n");
}
