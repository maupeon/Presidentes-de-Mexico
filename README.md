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

Checkout se crea exclusivamente desde `/api/create-checkout-session`; la clave nunca llega al navegador. `/api/leaderboard` busca PaymentIntents con `status=succeeded` y la metadata privada de esta app, y suma las contribuciones por presidente. Si Stripe Search no está disponible en la cuenta, usa sesiones completadas y pagadas como respaldo. En producción, configura las mismas variables en el proveedor de hosting y cambia a una clave live sólo después de probar el flujo completo.

## Comandos

```bash
npm run dev
npm run build
npm start
```

La aplicación está hecha con Next.js 13 y usa las imágenes históricas de `public/images`.
