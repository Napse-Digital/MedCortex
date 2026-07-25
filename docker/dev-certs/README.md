Coloque aqui os certificados locais usados pelo Vite em `https://app.localhost:3000`.

Arquivos esperados:

- `app.localhost.pem`
- `app.localhost-key.pem`

Exemplo com `mkcert`:

```powershell
mkcert -install
mkcert `
  -cert-file docker/dev-certs/app.localhost.pem `
  -key-file docker/dev-certs/app.localhost-key.pem `
  app.localhost localhost 127.0.0.1 ::1
```

Os arquivos `.pem` desta pasta ficam ignorados pelo Git e são montados no container `app` como somente leitura.
