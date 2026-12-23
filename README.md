# ZipForge em português do Brasil

Abra, teste e extraia arquivos ZIP, RAR e 7z no Windows. Você pode arrastar uma seleção para o Explorador, salvar uma pasta favorita e acompanhar o tempo restante da extração.

**[Baixar o ZipForge 0.4.9 para Windows x64](https://github.com/DigoTK/zipforge/releases/download/0.4.9/ZipForge-0.4.9-Windows-x64-Setup.exe)** · [Novidades](https://github.com/DigoTK/zipforge/releases/tag/0.4.9) · [SHA-256](https://github.com/DigoTK/zipforge/releases/download/0.4.9/ZipForge-0.4.9-Windows-x64-Setup.exe.sha256) · [Todas as versões](https://github.com/DigoTK/zipforge/releases)

Feche o ZipForge antes de executar o instalador. Ele inclui o mecanismo do 7-Zip, pode atualizar uma instalação existente e não possui assinatura digital.

![ZipForge 0.4.9 no tema preto com três arquivos selecionados pelo espaço à direita](docs/screenshot.png)

## Navegação e seleção

| Ação | Como fazer |
| --- | --- |
| Abrir uma pasta | Clique no nome. Para voltar, use a seta para cima ou clique em uma pasta no caminho acima da lista. |
| Ver só os arquivos do nível atual | Clique em **Ocultar pastas**. Para exibi-las de novo, clique em **Pastas**. Ao entrar em outra pasta, elas reaparecem. |
| Buscar em todas as pastas | Digite no campo de pesquisa. Cada resultado mostra o caminho completo dentro do arquivo compactado. |
| Selecionar tudo | Pressione **Ctrl+A** na lista ou marque a caixa do cabeçalho. Isso inclui os itens fora da tela e respeita a busca. Dentro de um campo, **Ctrl+A** seleciona o texto. |
| Selecionar um grupo | Clique e arraste na área livre à direita ou abaixo da lista. Segure **Ctrl** para acrescentar itens e use **Esc** para cancelar o gesto. |

## Extração

Para **arrastar até o destino**, deixe a pasta do Explorador visível ao lado do ZipForge. Arraste o nome de um arquivo ou uma das linhas selecionadas e solte na pasta aberta, sobre uma subpasta ou na Área de Trabalho. Se o ZipForge não reconhecer o destino, ele preserva a seleção. Tente novamente na área vazia da pasta ou use **Extrair**.

Para **escolher o destino no ZipForge**, marque os itens e clique em **Extrair**. Sem seleção, o aplicativo extrai todo o conteúdo, inclusive as pastas ocultas na lista.

- **Um arquivo selecionado** vai direto para o destino. Ao extrair `Materiais\Fotos\Montanha.jpg` para `D:\Projetos`, você recebe `D:\Projetos\Montanha.jpg`.
- **Uma pasta, vários itens ou o conteúdo completo** mantêm a estrutura interna do arquivo compactado.

### Atalhos de destino

<img src="docs/atalhos-extracao.png" width="560" alt="Janela de extração com pasta favorita configurada e a opção Perguntar selecionada">

**Área de Trabalho**, **Downloads** e **Favorito** criam uma pasta com o nome do arquivo compactado. Assim, ao clicar em **Downloads** para extrair `Expedição.zip`, os itens vão para `Downloads\Expedição`. Um arquivo selecionado individualmente fica direto nessa pasta.

| Destino | Comportamento |
| --- | --- |
| Área de Trabalho e Downloads | Usam as pastas do usuário atual, inclusive em outra unidade. Se o Windows não informar o caminho, o botão exibe reticências e permite escolher a pasta. |
| Favorito | Clique em **Favorito…**, escolha uma pasta e pressione **Iniciar**. Nas próximas vezes, o destino já aparece preenchido e o botão **Favorito** inicia a extração. Use **Alterar** ou **Remover** para mudar a preferência. |
| Último destino | Pressione **↑** na janela de extração para recuperar o destino da última extração concluída. Confira o caminho e clique em **Iniciar**. |
| Caminho manual | Use **Procurar…** ou digite um caminho para extrair diretamente nele. Os comandos do menu de contexto do Explorador também têm prioridade sobre o favorito. |

### Quando o arquivo já existe

**Pastas com o mesmo nome são mescladas.** Para cada arquivo repetido, escolha **Renomear** para manter ambas as cópias, **Substituir** para gravar a nova ou **Ignorar** para preservar a antiga. A caixa **Aplicar aos próximos conflitos desta extração** vale até o fim da operação.

<img src="docs/conflitos.png" width="560" alt="Aviso de arquivo repetido com opções de renomear, substituir ou ignorar">

### Tempo e velocidade

O rodapé mostra o tempo decorrido, o tempo restante estimado e a velocidade em MB/s ou GB/s. A estimativa considera o tamanho descompactado da seleção e as gravações recentes do processo de extração. Ela pode mudar se a velocidade variar ou se você ignorar arquivos.

![Extração em andamento com barra de progresso, tempo decorrido, estimativa e velocidade](docs/progresso.png)

Ao terminar, o tempo total aparece no aviso de conclusão e no rodapé. A duração inclui a verificação da senha e exclui o tempo gasto digitando.

![Rodapé com o nome do arquivo e a duração da última extração](docs/tempo-total.png)

### Arquivos com senha

Alguns arquivos ZIP permitem ver os nomes antes de digitar a senha. **Testar** e **Extrair** pedem a senha quando precisam ler o conteúdo protegido. O ZipForge confere a senha antes de gravar arquivos. Se ela estiver incorreta, tente novamente na mesma janela. A seleção, o destino e as decisões sobre arquivos repetidos são mantidos.

## Aparência e idioma

Abra **Tema** para combinar **Claro**, **Escuro** ou **Preto** com detalhes em **Roxo**, **Verde** ou **Vermelho**. As preferências ficam salvas neste computador. Para alternar entre português do Brasil, inglês e turco, clique em **PT-BR**, **EN** ou **TR**. Os comandos do Explorador seguem o idioma do Windows.

<details>
<summary>Ver o menu de temas com fundo preto e destaque verde</summary>

![Menu Tema da versão 0.4.9 com as opções de aparência e cor de destaque](docs/tema-preto-verde.png)

</details>

## Compilar no Windows

Use Node.js 20.19 ou superior na série 20, ou 22.12 ou posterior, Rust estável, WebView2, Visual Studio Build Tools com desenvolvimento para desktop em C++ e 7-Zip instalado. O script do projeto baixa o mecanismo de compactação e verifica seu SHA-256.

```powershell
git clone https://github.com/DigoTK/zipforge.git
Set-Location zipforge
npm ci
.\scripts\fetch-7z.ps1
npm run tauri build
```

O instalador fica em `src-tauri/target/release/bundle/nsis/`. Para desenvolvimento, use `npm run tauri dev`. Para verificar somente a interface, use `npm run build`.

O instalador usa o mesmo identificador do ZipForge original.

## Projeto e licença

Este fork do [ZipForge de shayan1019](https://github.com/shayan1019/zipforge) inclui a tradução brasileira e os recursos descritos acima. As capturas mostram a interface da versão 0.4.9 com arquivos, tempos e velocidades de exemplo. A [proposta de tradução para o projeto original](https://github.com/shayan1019/zipforge/pull/1) é independente das demais mudanças.

Consulte o [guia de contribuição](CONTRIBUTING.md) e a [documentação original](https://github.com/shayan1019/zipforge/blob/b2822d5cb027efc5ff51a98c64edd96fcb4c1c12/README.md) para formatos, requisitos e instruções de outras plataformas.

O ZipForge usa a [licença MIT](LICENSE). O mecanismo [7-Zip](https://www.7-zip.org/) é distribuído sob a GNU LGPL 2.1 ou posterior, com a restrição unRAR. Os avisos e as licenças do mecanismo acompanham os binários.
