# ZipForge em português do Brasil

Este fork do [ZipForge de shayan1019](https://github.com/shayan1019/zipforge) reúne navegação por pastas, atalhos de extração e temas personalizáveis. O aplicativo abre em português do Brasil e também oferece inglês e turco.

**[Baixar o instalador para Windows x64](https://github.com/DigoTK/zipforge/releases/latest)** · [Todas as versões](https://github.com/DigoTK/zipforge/releases)

Na página da versão, baixe o arquivo que termina em `-Setup.exe`. Feche o ZipForge antes de instalar. O instalador pode atualizar a versão original e não possui assinatura digital. O arquivo `.sha256` contém o código de verificação do download.

![Lista de arquivos no tema preto com destaque verde e o menu de aparência aberto](docs/tema-preto-verde.png)

## Como usar

| Para | Faça o seguinte |
| --- | --- |
| Explorar o arquivo | Clique em uma pasta para entrar. Use a seta para cima ao lado do caminho ou clique no nome de uma pasta anterior para voltar. |
| Ver apenas os arquivos do nível atual | Clique em **Ocultar pastas**. Clique em **Pastas** para exibi-las novamente. Ao entrar em outra pasta, elas voltam a aparecer. |
| Encontrar um item em qualquer subpasta | Digite na busca. Os resultados mostram o caminho completo de cada item. |
| Selecionar tudo | Pressione **Ctrl+A** na lista para marcar todos os itens da pasta ou da busca, inclusive os que estão fora da tela. Dentro de um campo de texto, o atalho seleciona o texto. |
| Mudar as cores | Abra **Tema**. Combine **Claro**, **Escuro** ou **Preto** com **Roxo**, **Verde** ou **Vermelho**. O aplicativo salva as escolhas. |
| Trocar o idioma | Clique em **PT-BR**, **EN** ou **TR** no canto superior direito. |

## Seleção e extração com o mouse

Arraste pela **área livre à direita** ou pelo espaço vazio abaixo da lista. A seleção acompanha as linhas e a lista rola ao aproximar o ponteiro das bordas. Segure **Ctrl** para adicionar itens ou pressione **Esc** para cancelar.

No Windows, deixe a janela do ZipForge e a pasta do Explorador visíveis lado a lado. Arraste o nome de um item ou uma das linhas selecionadas e solte na pasta aberta, sobre uma subpasta ou na Área de Trabalho. A extração começa sem abrir o seletor de pastas. Se o destino não for reconhecido, a seleção é mantida. Tente soltar em uma área vazia da pasta ou use **Extrair**.

## Extração rápida

Marque os itens desejados e clique em **Extrair**. Sem seleção, a extração inclui todo o conteúdo do arquivo compactado, inclusive as subpastas ocultas.

Se você marcar **um único arquivo**, ele vai direto para a pasta de destino, sem recriar as pastas internas. Por exemplo, ao escolher **Y** como destino de **A\B\foto.jpg**, o resultado será **Y\foto.jpg**. Ao selecionar uma pasta, vários itens ou todo o conteúdo, o ZipForge preserva a estrutura interna.

**Área de Trabalho**, **Downloads** e **Favorito** usam uma pasta com o nome do arquivo, sem a extensão. Por exemplo, ao extrair **Fotos.zip** em Downloads, o conteúdo fica em **Downloads\Fotos**. Se a pasta já existir, os conteúdos serão mesclados. Isso também vale ao clicar em **Iniciar** com o destino favorito preenchido automaticamente.

- **Área de Trabalho** e **Downloads** usam as pastas que o sistema informa para o usuário atual, inclusive em outra unidade. Um clique inicia a extração. Se o sistema não informar o caminho, o atalho exibe reticências e abre o seletor de pastas. Nesse caso, escolha o destino e clique em **Iniciar**.
- **Favorito…** abre o seletor na primeira vez. Escolha a pasta e clique em **Iniciar** para extrair. A partir daí, o destino já vem preenchido ao abrir **Extrair** e o botão **★ Favorito** extrai diretamente. Use **Alterar** ou **Remover** para gerenciar a preferência salva neste computador.
- **↑ Último destino** recupera a pasta da última extração concluída com sucesso. A tecla **↑** faz o mesmo na janela de extração. Confira o caminho e clique em **Iniciar**.
- **Procurar** permite mudar o destino só desta vez. Ao escolher ou digitar um caminho manualmente, o ZipForge extrai diretamente nele. Os comandos **Extrair aqui** e **Extrair para uma pasta** do Explorador também têm prioridade sobre o favorito.

## Arquivos com o mesmo nome

Por padrão, o ZipForge mescla pastas e pergunta como tratar cada arquivo que já existe no destino. **Renomear** mantém as duas cópias, **Substituir** grava a nova no lugar da antiga e **Ignorar** preserva somente a antiga. A caixa **Aplicar aos próximos conflitos desta extração** repete a escolha até o fim da operação. Você também pode definir uma ação antes de clicar em **Iniciar**.

![Janela de extração com Área de Trabalho, Downloads, Favorito e Último destino](docs/atalhos-extracao.png)

## Tempo e velocidade

Durante a extração, o rodapé mostra o tempo decorrido, a estimativa de tempo restante e a velocidade em MB/s ou GB/s. No Windows, o ZipForge mede as gravações do processo de extração nos últimos segundos. A estimativa usa o tamanho descompactado dos itens selecionados e pode mudar se a velocidade variar ou se arquivos forem ignorados.

O tempo total inclui a verificação de arquivos protegidos. O tempo gasto digitando a senha fica de fora. Ao concluir, a duração aparece no aviso e permanece no rodapé enquanto o aplicativo estiver aberto, até a próxima extração bem-sucedida.

## Arquivos com senha

Alguns arquivos ZIP permitem ver os nomes antes de digitar a senha. Nesse caso, **Testar** e **Extrair** pedem a senha quando precisam ler o conteúdo protegido. Isso também vale para uma pasta que contém arquivos protegidos.

O ZipForge confere a senha antes de gravar os arquivos. Essa etapa pode aumentar o tempo de extração. Se a senha estiver incorreta, tente novamente na mesma janela. A seleção, o destino e a opção de substituição são mantidos.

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

O instalador usa o mesmo identificador do ZipForge original e pode atualizar uma instalação existente. Os nomes dos comandos do Explorador seguem o idioma do Windows. A troca de idioma dentro do aplicativo afeta apenas a interface.

## Projeto e licença

Os testes de interface foram executados no Windows com chamadas do Tauri simuladas e extrações de exemplo pelo 7-Zip. As capturas usam dados de exemplo. A [proposta de tradução para o projeto original](https://github.com/shayan1019/zipforge/pull/1) é independente das demais mudanças.

Consulte o [guia de contribuição](CONTRIBUTING.md) e a [documentação original](https://github.com/shayan1019/zipforge/blob/b2822d5cb027efc5ff51a98c64edd96fcb4c1c12/README.md) para formatos, requisitos e instruções de outras plataformas.

O ZipForge usa a [licença MIT](LICENSE). O mecanismo [7-Zip](https://www.7-zip.org/) é distribuído sob a GNU LGPL 2.1 ou posterior, com a restrição unRAR. Os avisos e as licenças do mecanismo acompanham os binários.
