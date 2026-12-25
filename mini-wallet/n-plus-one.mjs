// Tái hiện N+1 query bằng TypeORM, rồi sửa. Chỉ đọc, không ghi gì vào database.
//   node n-plus-one.mjs          lấy 10 giao dịch
//   node n-plus-one.mjs 1000     lấy 1000 giao dịch
//   SQL=1 node n-plus-one.mjs    in từng câu SQL TypeORM gửi đi
import assert from "node:assert/strict";
import { DataSource, EntitySchema, In } from "typeorm";

const N = Number(process.argv[2] ?? 10);

// ---------- entity ----------
const Wallet = new EntitySchema({
  name: "Wallet",
  tableName: "wallets",
  columns: {
    id: { type: "bigint", primary: true },
    userId: { type: "bigint", name: "user_id" },
    currency: { type: "text" }
  }
});

const Transaction = new EntitySchema({
  name: "Transaction",
  tableName: "transactions",
  columns: {
    id: { type: "bigint", primary: true },
    fromWalletId: { type: "bigint", name: "from_wallet_id" },
    amount: { type: "numeric" }
  },
  relations: {
    fromWallet: {
      type: "many-to-one",
      target: "Wallet",
      joinColumn: { name: "from_wallet_id" }
    }
  }
});

// ---------- đếm query ----------
let soQuery = 0;
const boQua = () => {};
const logger = {
  logQuery(sql) {
    soQuery++;
    if (process.env.SQL) console.log(`  [${soQuery}] ${sql}`);
  },
  logQueryError: (err, sql) => console.error("Query lỗi:", String(err), sql),
  logQuerySlow: boQua,
  logSchemaBuild: boQua,
  logMigration: boQua,
  log: boQua
};

const db = new DataSource({
  type: "postgres",
  url:
    process.env.DATABASE_URL ?? "postgres://lab:lab@localhost:5432/mini_wallet",
  entities: [Wallet, Transaction],
  synchronize: false, // không cho TypeORM tự sửa schema
  logger
});

// ---------- bản lỗi ----------
async function banLoi() {
  const txs = await db
    .getRepository("Transaction")
    .find({ order: { id: "DESC" }, take: N });
  for (const tx of txs) {
    tx.fromWallet = await db
      .getRepository("Wallet")
      .findOneBy({ id: tx.fromWalletId });
  }
  return txs;
}

// ---------- bản sửa: PHẦN CỦA BẠN ----------
// Đang giống hệt bản lỗi. Sửa lại để còn 1 hoặc 2 query, kết quả trả về giữ nguyên.
async function banSua() {
  const txs = await db
    .getRepository("Transaction")
    .find({ order: { id: "DESC" }, take: N });
  const walletIds = txs.map((tx) => tx.fromWalletId);
  const wallets = await db
    .getRepository("Wallet")
    .findBy({ id: In(walletIds) });
  const walletMap = new Map(wallets.map((w) => [w.id, w]));
  for (const tx of txs) {
    tx.fromWallet = walletMap.get(tx.fromWalletId);
  }
  return txs;
}

// ---------- đo và so ----------
async function do_(ten, fn) {
  if (process.env.SQL) console.log(`\n${ten}`);
  soQuery = 0;
  const batDau = performance.now();
  const kq = await fn();
  console.log(
    `${ten}: ${soQuery} query, ${(performance.now() - batDau).toFixed(1)} ms`
  );
  return { kq, soQuery };
}

await db.initialize();
try {
  await banSua(); // chạy nháp cho nóng máy, không tính
  const loi = await do_("Bản lỗi", banLoi);
  const sua = await do_("Bản sửa", banSua);

  assert.deepEqual(sua.kq, loi.kq, "Bản sửa trả về dữ liệu khác bản lỗi");
  console.log(
    sua.soQuery <= 2
      ? "ĐẠT: hết N+1, dữ liệu giống nhau"
      : "CHƯA ĐẠT: bản sửa vẫn còn N+1"
  );
} finally {
  await db.destroy();
}
