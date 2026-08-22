# La Silla

Leaderboard satírico de presidentes de México inspirado en la mecánica de outbid.lol. Cada pago impulsa a un presidente y el total confirmado por Stripe define su lugar.

## Ejecutar localmente

```bash
npm install
cp .env.example .env.local
npm run dev
```

Sin `STRIPE_SECRET_KEY`, la aplicación entra automáticamente en modo demo: carga importes de ejemplo y permite probar el flujo sin hacer cargos.

## Conectar Stripe

1. Copia tu clave secreta de prueba (`sk_test_…`) desde el Dashboard de Stripe.
2. Ponla en `.env.local` como `STRIPE_SECRET_KEY`.
3. Define `NEXT_PUBLIC_SITE_URL` con la URL pública al desplegar.
4. Reinicia el servidor.

Checkout se crea exclusivamente desde `/api/create-checkout-session`; la clave nunca llega al navegador. Al pagar, Stripe redirige a `/gracias` con el identificador de Checkout. `/api/checkout-session` verifica esa sesión directamente y personaliza la confirmación. `/api/leaderboard` usa la lista de sesiones completadas y pagadas —no Stripe Search— para que una aportación recién hecha aparezca sin esperar a la propagación del índice de búsqueda. La página abierta también actualiza el tablero al recuperar el foco y cada 15 segundos.

En producción, configura las mismas variables en Vercel y cambia a una clave live sólo después de probar el flujo completo.

## Comandos

```bash
npm run dev
npm run build
npm start
```

La aplicación está hecha con Next.js 13 y usa las imágenes históricas de `public/images`.
