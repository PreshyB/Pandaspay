# PayTight — Mobile

React Native app (Expo + TypeScript) for the PayTight buyer and seller flows, against the same backend as `../web`.

## Run it on your phone (Expo Go)

You need Node 22 or newer, the backend running (`../backend/README.md`), and your phone on the **same Wi-Fi** as your computer.

```bash
cd mobile
npm install
npx expo install --fix     # lines every Expo package up with the Expo SDK (do this once, and after any upgrade)
npx expo start
```

Scan the QR code with Expo Go (Android) or the Camera app (iPhone).

### If Expo Go shows an error

| What it says | What to do |
| --- | --- |
| "Project is incompatible with this version of Expo Go" / SDK version mismatch | Expo Go only opens the SDK it was built for. Move the project to that SDK: `npx expo install expo@^NN.0.0 --fix` (NN is the SDK number in the message), then `npx expo start -c`. |
| Red screen with "Unable to resolve module" or a stale bundle | `npx expo start -c` (clears the cache). If it persists: delete `node_modules` and run `npm install && npx expo install --fix`. |
| "Can't reach the PayTight server at http://…:3000" | Start the backend, keep phone and computer on the same Wi-Fi, and allow port 3000 through your computer's firewall. On guest or office Wi-Fi that isolates devices, use `npx expo start --tunnel` and run the backend through a tunnel (set `EXPO_PUBLIC_API_BASE_URL`, below). |
| Anything else | `npx expo-doctor` lists mismatched packages. |

### Where the app finds the backend

The app works this out by itself: it uses the address of the computer running `expo start`, port 3000. Override it by creating `mobile/.env`:

```
EXPO_PUBLIC_API_BASE_URL=http://192.168.1.23:3000
```

## What's here

- **Welcome and account**: signed-out people see the banner and how it works, then create an account or sign in with an email code. Signing in opens a dashboard for that account: a buyer dashboard (product code, your orders), or, once an admin approves a seller application, the seller workspace too (overview, orders, products). Everyone starts as a buyer. While the backend runs without an email provider, the code is shown on screen in the test version.
- **Buyer**: enter a product code → product screen (photo, choices such as size or colour) → buy now → order status with the order and payment-protection badges kept separate → confirm delivery or open a dispute.
- **Seller**: apply to sell (an admin approves you on the web at `/admin/sellers`), then list products and accept, decline and ship orders.

Sellers can also do these on the phone: add photos to products (choose from the library or take a photo), set the store location and delivery zones, and view sales, add a bank account and request payouts.

Buying: choose how to pay (bank transfer, mobile money or card), then a payment-processing screen and a payment-successful screen. Everyone can also add a refund account (Account tab). Applying to sell is three steps: business, identity (ID type and last 4 digits only), review.

Not in the app yet: the cart (the app buys one product at a time), product choices such as size or colour when listing, and the admin screens (those stay on the website).

After pulling an update that adds a package (photo picking uses `expo-image-picker`), run `npm install --legacy-peer-deps` and `npx expo install --fix` again, then `npx expo start -c`.
