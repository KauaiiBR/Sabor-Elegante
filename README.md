# Sabor Elegante

Site demonstrativo de restaurante com experiência editorial, cardápio interativo, pedidos, solicitações de reserva, contato e painel de gestão local.

## Rodar localmente

Requer **Node.js 24 ou superior**. Não há dependências externas para instalar.

```bash
npm start
```

Abra <http://localhost:3000>. Para executar os testes: `npm test`.

> Abrir `index.html` diretamente no navegador não ativa as funcionalidades: use o servidor, pois o cardápio e os formulários dependem da API.

## Funcionalidades

- Cardápio carregado pela API, filtros por categoria e carrinho persistente no navegador.
- Quantidades, remoção e envio de pedido com **preços calculados no servidor**.
- Reservas e mensagens registradas em SQLite (`data/sabor-elegante.sqlite`), com validação no servidor.
- Protocolo de acompanhamento em `GET /api/orders/:code` ou `GET /api/reservations/:code`.
- Gestão opcional em `/admin.html` para ver pedidos, reservas e mensagens e atualizar status.

Para ativar a gestão, defina uma chave forte antes de iniciar o servidor:

```powershell
$env:ADMIN_TOKEN = "uma-chave-longa-e-aleatoria"
npm start
```

O painel pede essa chave a cada acesso. Não compartilhe o token e use HTTPS em produção. O banco SQLite **não** é servido publicamente e é ignorado pelo Git.

## Antes de publicar

Este é um **projeto de demonstração**: nome, textos, pratos, preços e fotos do Unsplash são ilustrativos. Substitua por informações, fotos licenciadas e contatos reais. O pedido é uma solicitação registrada, **não** cobra pagamento nem garante disponibilidade; a reserva fica **pendente** até confirmação humana. Não há integração com e-mail, WhatsApp, gateway de pagamento ou controle de estoque/mesas. Para uso real, configure hospedagem Node com armazenamento persistente, HTTPS, política de privacidade e um canal operacional para acompanhar o painel.

Inspiração visual (não copiada): [Restaurant GEM](https://www.awwwards.com/sites/restaurant-gem), [Qissa](https://www.awwwards.com/sites/qissa-a-tale-of-food) e [Zur Linde Rotkreuz](https://www.awwwards.com/sites/zur-linde-rotkreuz).
