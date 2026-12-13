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
  ["Cannot open the file as archive", "Não foi possível abrir o arquivo compactado"],
  ["Can not open file", "Não foi possível abrir o arquivo"],
  ["Cannot open file", "Não foi possível abrir o arquivo"],
  ["Can not open output file", "Não foi possível abrir o arquivo de destino"],
  ["The system cannot find the file specified.", "O sistema não encontrou o arquivo especificado."],
  ["Access is denied.", "Acesso negado."],
  ["There is not enough space on the disk.", "Não há espaço suficiente no disco."],
  ["Break signaled", "Operação interrompida. Se o arquivo for protegido, confira a senha."],
  ["Cannot open encrypted archive. Wrong password?", "Não foi possível abrir o arquivo protegido. Confira a senha."],
  ["Cannot open encrypted archive", "Não foi possível abrir o arquivo protegido"],
  ["Enter password (will not be echoed)", "Digite a senha para continuar"],
  ["Data Error in encrypted file", "Erro nos dados criptografados"],
  ["CRC Failed in encrypted file", "Falha na verificação CRC do arquivo protegido"],
  ["Unexpected end of archive", "Fim inesperado do arquivo compactado"],
  ["There are data after the end of archive", "Há dados após o fim do arquivo compactado"],
  ["Missing volume", "Falta uma parte do arquivo compactado"],
  ["Unavailable data", "Dados indisponíveis"],
  ["Unavailable start of archive", "O início do arquivo está indisponível"],
  ["Unsupported feature", "Recurso incompatível"],
  ["Unsupported archive type", "Formato de arquivo incompatível"],
  ["Can not open the file as archive", "Não foi possível abrir o arquivo compactado"],
  ["Can not open encrypted archive", "Não foi possível abrir o arquivo protegido"],
  ["Can not create output directory", "Não foi possível criar a pasta de destino"],
  ["Can not create folder", "Não foi possível criar a pasta"],
  ["Cannot create folder", "Não foi possível criar a pasta"],
  ["Cannot open output file", "Não foi possível abrir o arquivo de destino"],
  ["Can not create output file", "Não foi possível criar o arquivo de destino"],
  ["Can not delete output file", "Não foi possível remover o arquivo de destino"],
  ["Can not delete the file", "Não foi possível remover o arquivo"],
  ["Can not rename the file", "Não foi possível renomear o arquivo"],
  ["Can not update the archive", "Não foi possível atualizar o arquivo compactado"],
  ["Can not open the file", "Não foi possível abrir o arquivo"],
  ["Can not find archive", "Arquivo compactado não encontrado"],
  ["Cannot find archive", "Arquivo compactado não encontrado"],
  ["No files to process", "Nenhum arquivo para processar"],
  ["No files to extract", "Nenhum arquivo para extrair"],
  ["The system cannot find the path specified.", "O sistema não encontrou o caminho especificado."],
  ["The process cannot access the file because it is being used by another process.", "Outro programa está usando o arquivo."],
  ["The filename or extension is too long.", "O nome do arquivo ou a extensão é longo demais."],
  ["The directory name is invalid.", "O nome da pasta é inválido."],
  ["The device is not ready.", "O dispositivo não está pronto."],
  ["The disk is full.", "O disco está cheio."],
  ["No space left on device", "Não há espaço disponível no dispositivo"],
  ["No such file or directory", "Arquivo ou pasta não encontrado"],
  ["Permission denied", "Acesso negado"],
  ["Read-only file system", "O sistema de arquivos permite apenas leitura"],
  ["File exists", "O arquivo já existe"],
  ["Not a directory", "O caminho não é uma pasta"],
  ["Is a directory", "O caminho aponta para uma pasta"],
  ["Invalid argument", "Argumento inválido"],
  ["File name too long", "Nome de arquivo muito longo"],
  ["Not enough memory", "Memória insuficiente"],
  ["Out of memory", "Memória insuficiente"],
  ["System ERROR", "Erro do sistema"],
  ["Command Line Error", "Erro nos parâmetros de execução"],
  ["Open ERROR", "Erro ao abrir"],
  ["Sub items Errors", "Erros nos itens internos"],
  ["Archives with Errors", "Arquivos com erros"],
  ["ERRORS", "Erros"],
  ["WARNINGS", "Avisos"],
  ["WARNING", "Aviso"],
  ["ERROR", "Erro"],
];
prefixos.sort((a, b) => b[0].length - a[0].length);

const codigos: Record<string, string> = {
  1: "A operação terminou com avisos. Confira se todos os itens foram processados.",
  2: "O 7-Zip não conseguiu concluir a operação.",
  7: "O 7-Zip recebeu parâmetros inválidos.",
  8: "Memória insuficiente para concluir a operação.",
  255: "Operação interrompida.",
};

function traduzirLinha(line: string): string {
  const msg = line.trim();
  if (msg === "ENCRYPTED") return "Senha incorreta ou arquivo criptografado.";
  if (msg === "Erro") return "Não foi possível concluir a operação.";
  if (msg === "Arşiv açılamadı: Is not archive") return "Não foi possível abrir o arquivo. Verifique o formato do arquivo.";
  const codigo = /^7z hata kodu: (-?\d+)$/.exec(msg)?.[1];
  if (codigo) return codigos[codigo] || "Código de erro do 7-Zip: " + codigo;
  if (/^Arşiv motoru bulunamadı/.test(msg)) return "Mecanismo de compactação não encontrado. Reinstale o ZipForge.";
  const text = msg.replace(/^ERROR\s*:\s*/i, "");
  if (/^Can(?:not| not) open (?:the )?file as (?:\S+ )?archive\b/i.test(text)) {
    return "Não foi possível abrir o arquivo. Verifique o formato ou se faltam partes.";
  }
  const pair = prefixos.find(([p]) =>
    text.slice(0, p.length).toLowerCase() === p.toLowerCase() && /^(?:$|[ :.!])/.test(text.slice(p.length)));
  if (!pair) return text;
  const suffix = text.slice(pair[0].length);
  if (/^\s*:\s+/.test(suffix) && /^(?:Arşiv|7z |Geçici|Can ?not |System ERROR)/i.test(pair[0])) {
    const detail = suffix.replace(/^\s*:\s+/, "");
    if (detail === pair[0]) return pair[1];
    return pair[1] + ": " + traduzirLinha(detail);
  }
  return pair[1] + suffix;
}

export function mensagem(msg: string): string {
  const linhas = msg.trim().split(/\r?\n/).filter(s => s.trim());
  const traduzidas = linhas.map(traduzirLinha);
  if (!linhas.length) return "Não foi possível concluir a operação.";
  if (traduzidas.every((s, i) => s === linhas[i].trim().replace(/^ERROR\s*:\s*/i, ""))) {
    return "Não foi possível concluir a operação.\nDetalhes técnicos: " + msg;
  }
  return traduzidas.join("\n");
}
