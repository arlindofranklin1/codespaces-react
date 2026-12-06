# Meu Futuro Agora

Aplicativo React com cadastro, login e perfil usando Supabase Auth e Storage.

## Configuração do Supabase

1. Crie um projeto no Supabase e copie a URL do projeto e a chave pública (anon/publishable) em **Project Settings → API**.
2. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Crie no Storage um bucket público chamado `avatars` (ou use outro nome em `VITE_SUPABASE_AVATAR_BUCKET`). O cadastro envia as fotos para esse bucket e grava `full_name` e `avatar_url` nos metadados do usuário.
4. Em **Authentication → URL Configuration**, configure a URL local e as URLs do app publicado. Se a confirmação de email estiver ativada, a pessoa confirma o email antes de entrar.
5. Reinicie o servidor depois de alterar `.env`.

As credenciais públicas ficam no frontend por desenho do Supabase. Nunca coloque a `service_role` key no app. Para restringir os envios de avatar em produção, configure políticas de Storage que permitam que cada usuário autenticado grave somente em uma pasta com o próprio ID (`auth.uid()`).

## Rodar localmente

```sh
npm install
npm start
```

O app fica disponível em [http://localhost:3000](http://localhost:3000).
