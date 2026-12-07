# KUIDA

Crie o MVP de uma plataforma web chamada "Trilha" (nome provisório), em português do Brasil, para escolas pequenas de educação infantil e ensino fundamental. A plataforma é a memória da escola sobre cada aluno: a professora relata por áudio no WhatsApp, o sistema organiza o relato por aluno, a coordenação aprova o que vai para a família e os documentos saem prontos.

NESTA PRIMEIRA VERSÃO: não conecte banco de dados, login real, WhatsApp nem IA. Use dados fictícios semeados no próprio front-end, com estado persistido no navegador, organizados em uma camada de dados separada (tipos e funções de acesso) para depois trocarmos por Postgres. Mostre uma faixa discreta e fixa: "Demonstração com dados fictícios".

DADOS FICTÍCIOS: uma escola ("Escola Girassol"), 6 turmas (Infantil 3, Infantil 4, Infantil 5, 1º ano, 2º ano, 3º ano), 8 professoras, cerca de 90 alunos com nomes brasileiros variados, 4 meses de histórico (julho a outubro de 2026). Cerca de 8 alunos têm perfil de apoio (inclusão). Inclua registros realistas e sempre factuais, por exemplo: "Recortou sozinho pela primeira vez", "Chorou na chegada pela terceira vez na semana", "Empurrou um colega no parque; conversei com os dois".

PERFIS (seletor no cabeçalho para simular permissão): Direção, Coordenação e Professora. A Professora vê só as próprias turmas e não vê o radar de retenção. Dados de apoio/inclusão só aparecem para quem atende o aluno.

TELAS:
1. Visão geral: indicadores (alunos acompanhados no mês, cobertura de registros por turma em %, alertas abertos, resumos aguardando aprovação, famílias em atenção). Filtros por turma, série e faixa etária. Gráfico de comparação mês a mês POR TURMA.
2. Turmas: lista com professora, número de alunos, cobertura de registros e evolução mensal.
3. Alunos: lista com busca e filtros; para cada aluno, a situação do mês em cada trilha.
4. Página do aluno, com abas:
   - Linha do tempo mensal com 5 trilhas: Aprendizagem (dividida por disciplina), Emocional, Comportamental, Social (interação com colegas) e Casa (visão da família). Em cada mês e trilha: resumo curto, situação (Avançou / Estável / Atenção) e os fatos datados que sustentam.
   - Apoio (só para alunos com perfil de apoio): metas do plano individual, estratégias que funcionaram e evolução por meta. O nome do documento é configurável (PEI, PDI ou Plano de AEE).
   - Documentos: parecer descritivo em rascunho montado a partir dos registros (editável, com botão "Assinar" pela professora e exportação em PDF) e ocorrências.
   - Família: resumos enviados, status de leitura e respostas do formulário da família.
5. Registros: caixa de entrada dos relatos das professoras. Botão "Novo relato" que simula a transcrição de um áudio: a professora digita ou cola o texto, o sistema identifica os nomes de alunos da turma no texto, divide em um registro por aluno, sugere a trilha e pede confirmação antes de salvar.
6. Aprovações: fila de resumos para as famílias, com aprovar, editar e rejeitar, inclusive em lote. Nada vai para a família sem aprovação.
7. Alertas: gerados por regras simples e visíveis (ex.: 3 registros de choro na chegada em 7 dias; aluno há 3 semanas sem registro; família que não abriu os 3 últimos resumos). Cada alerta mostra o motivo, sugere uma ação e só pode ser encerrado com uma providência registrada por uma pessoa.
8. Radar de rematrícula (Direção e Coordenação): famílias em atenção, com os sinais que levaram a isso e a ação sugerida. Não use dado financeiro.
9. Conversas: visualização simulada do assistente no WhatsApp com as famílias. O assistente sempre se identifica como assistente virtual, responde só com conteúdo aprovado e tem botão "Encaminhar para a coordenação".
10. Configurações: dados da escola, turmas, importação de alunos por CSV, janela de horário para mensagens às professoras, nome do plano individual (PEI/PDI/Plano de AEE) e perfis de acesso.

REGRAS DE PRODUTO OBRIGATÓRIAS:
- Nunca comparar ou ranquear crianças entre si. Comparações só entre turmas e do aluno com ele mesmo ao longo do tempo. Também não ranquear professoras.
- Somente fatos observados. Nenhum texto com diagnóstico, suspeita de diagnóstico ou rótulo (nada de "indícios de TDAH").
- Em registro que envolve dois alunos, cada família vê apenas o próprio filho, sem o nome do outro.
- Todo alerta explica o motivo. Quem decide é sempre uma pessoa.

DESIGN: interface calma, acolhedora e profissional, pensada para coordenadoras e donas de escola, não para técnicos. Navegação lateral no computador e inferior no celular; totalmente responsiva. Tipografia legível, bom contraste, estados vazios bem cuidados. Use cor com parcimônia para as situações (Avançou, Estável, Atenção) e sempre acompanhe a cor com texto ou ícone.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://kuida.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/7ae2d351-08f4-4ddf-b9e0-370b2ef6b820).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
