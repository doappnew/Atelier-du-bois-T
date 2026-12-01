import { Asset, Horizon, Keypair, Memo, Operation, TransactionBuilder } from "@stellar/stellar-sdk";
import { config } from "./config.js";

// Soumission d'un paiement application -> utilisateur sur Pi TESTNET uniquement.
// La clé secrète du portefeuille (PI_WALLET_SEED) n'est jamais journalisée.
const HORIZON_TESTNET = "https://api.testnet.minepi.com";
const PASSPHRASE_TESTNET = "Pi Testnet";

export class A2uError extends Error {
  constructor(public code: string, public status: number | null = null) {
    super(code);
  }
}

// Construit, signe et soumet la transaction ; renvoie le txid. Le memo est l'identifiant du paiement Pi.
export async function submitA2uPayment(
  identifier: string,
  toAddress: string,
  amount: number,
  expectedFrom?: string,
): Promise<string> {
  let keypair: Keypair;
  try {
    keypair = Keypair.fromSecret(config.PI_WALLET_SEED);
  } catch {
    throw new A2uError("wallet_seed_invalid");
  }
  if (expectedFrom && expectedFrom !== keypair.publicKey()) throw new A2uError("wallet_mismatch");
  if (Buffer.byteLength(identifier) > 28) throw new A2uError("memo_too_long");
  try {
    const server = new Horizon.Server(HORIZON_TESTNET);
    const account = await server.loadAccount(keypair.publicKey());
    const baseFee = await server.fetchBaseFee();
    const tx = new TransactionBuilder(account, { fee: String(baseFee), networkPassphrase: PASSPHRASE_TESTNET })
      .addOperation(Operation.payment({ destination: toAddress, asset: Asset.native(), amount: amount.toFixed(7) }))
      .addMemo(Memo.text(identifier))
      .setTimeout(180)
      .build();
    tx.sign(keypair);
    const res = await server.submitTransaction(tx);
    return res.hash;
  } catch (e) {
    if (e instanceof A2uError) throw e;
    const status = (e as { response?: { status?: number } }).response?.status ?? null;
    throw new A2uError("horizon_error", status);
  }
}
