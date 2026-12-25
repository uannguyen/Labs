# Bài tập SQL (Lab Phiên 1)

10 đề từ dễ đến khó trên database `mini_wallet` (container `lab-postgres-1`, user `lab`). Đề có **[Lab]** là phần bắt buộc của Phiên 1 trong `On-tap/04-sql-quan-he.md` (repo `interview-pre`).

**Lưu ý về dữ liệu**

- Seed bằng [`../seed.mjs`](../seed.mjs) (seed lại ngày 25/11/2026, cố định nên chạy lại ra đúng dữ liệu này). Đầu file ghi từng biến số và bẫy nó làm lộ.
- Dữ liệu từ 11/2025 đến hết 11/2026 (tháng 10: 17.933 giao dịch, tháng 11: 20.368), cộng giao dịch đúng mốc `00:00` ngày 01/10, 01/11 và 01/12. Mọi đề dùng tháng 10 cố định: `created_at >= '2026-10-01' AND created_at < '2026-11-01'`. Có giao dịch nằm đúng mốc nên viết `>` hay `<=` là lệch số. Tháng 11 có cả ngày sau hôm nay, nên query dùng `now()` sẽ không thấy 3.779 giao dịch "tương lai".
- `wallets.id` bắt đầu từ 1001 và không bao giờ trùng `user_id`. User có 0, 1, 2 hoặc 3 ví (849 user không có ví). JOIN nhầm cột giờ ra sai, không còn đúng nhờ trùng hợp.
- Tên user trùng nhiều (chỉ 192 tên khác nhau), 330 user có `name` NULL. Gom theo tên là gộp nhầm người.
- Có ví không gửi gì, ví chỉ nhận, ví ngừng hoạt động giữa chừng, và giao dịch chuyển giữa hai ví của cùng một user.
- Giao dịch luôn cùng currency hai đầu. Cộng `amount` theo từng currency thì có nghĩa; cộng lẫn VND với USD thì vẫn vô nghĩa.
- "Người gửi" đi theo `from_wallet_id`, "người nhận" đi theo `to_wallet_id`.

**Cách làm:** ghi dự đoán (số dòng, có dùng index không) trước khi chạy. Xong thì đối chiếu bảng số ở cuối file.

---

## Dễ

### 1. Lấy 10 giao dịch có amount lớn nhất trong tháng 10. Cột: id, from_wallet_id, to_wallet_id, amount, created_at

```sql
select id, from_wallet_id, to_wallet_id, amount, created_at
from transactions t
where t.created_at >= '2026-10-01' and t.created_at < '2026-11-01'
order by amount desc
limit 10
```

### 2. Với mỗi currency, tính số ví, tổng balance và số dư trung bình

- Đầu tiên là gom nhóm currency, count tổng ví của mỗi loại, count balance

```sql
select currency, count(*) as tong_so, sum(balance) as tong_tien, AVG(balance) as trung_binh
from wallets
group by currency
```

### 3. [Lab: tổng số dư theo user] Tính tổng số dư theo từng cặp user và currency, sắp giảm dần. Cột: id, name, currency, tong_so_du. Tự trả lời: vì sao nên GROUP BY u.id chứ không chỉ u.name?

```sql
select u.id, u.name, w.currency, sum(w.balance) as tong_so_du
from wallets w
join users u on u.id = w.user_id
group by u.id, w.currency
order by tong_so_du desc
```

---

## Trung bình

### 4. Lấy lại 10 giao dịch của đề 1, thêm email người gửi và email người nhận. Phải JOIN wallets và users mỗi bảng hai lần

```sql
select t.id, t.from_wallet_id, t.to_wallet_id, t.amount, t.created_at, us.email as email_gui, ur.email as email_nhan
from transactions t
join wallets ws on ws.id = t.from_wallet_id
join users us on us.id = ws.user_id
join wallets wr on wr.id = t.to_wallet_id
join users ur on ur.id = wr.user_id
where t.created_at >= '2026-10-01' and t.created_at < '2026-11-01'
order by amount desc
limit 10
```

### 5. [Lab: top 10 user] Tìm top 10 user gửi nhiều giao dịch nhất trong tháng 10. Cột: name, so_gd, tong_gui

```sql

select u.id, u.name, count(t.id) as so_gd, sum (t.amount) as tong_gui
from transactions t
join wallets w on w.id = t.from_wallet_id
join users u   on u.id = w.user_id
where t.created_at >= '2026-10-01' and t.created_at < '2026-11-01'
group by u.id
order by so_gd desc, u.id desc
limit 10
```

### 6. [Lab: GROUP BY + HAVING] Trong tháng 10, chỉ tính các giao dịch có amount >= 100000, rồi tìm user có ít nhất 5 giao dịch như vậy. Tự trả lời: điều kiện nào đặt ở WHERE, điều kiện nào đặt ở HAVING, và vì sao?

- ở where là filter theo từng row, còn having là filter theo 1 rổ sau khi group lại

```sql
select u.id, u.name
from transactions t
join wallets w on w.id = t.from_wallet_id
join users u   on u.id = w.user_id
where t.created_at >= '2026-10-01' and t.created_at < '2026-11-01' and t.amount >= 100000
group by u.id
having count(t.id) >= 5
```

### 7. [Lab: LEFT JOIN + IS NULL] Làm hai ý

- a. Tìm user chưa từng gửi giao dịch nào.

```sql
--- cách 1
select u.id
from users u
left join wallets w on w.user_id = u.id
left join transactions t on t.from_wallet_id = w.id
group by u.id
having count(t.id) = 0

--- cách 2
```

- b. Tìm user không có giao dịch nào trong tháng 10, cả gửi lẫn nhận.

```sql
select u.id
from users u
left join wallets w on w.user_id = u.id
left join transactions t on (t.from_wallet_id = w.id or t.to_wallet_id = w.id) and t.created_at >= '2026-10-01' and t.created_at < '2026-11-01'
group by u.id
having count(t.id) = 0
```

---

## Khó

### 8. [Lab: bẫy LEFT JOIN] Liệt kê mọi user kèm số giao dịch gửi trong tháng 10, user không gửi thì hiện 0

Viết hai bản: điều kiện ngày đặt ở `ON` và đặt ở `WHERE`. Trước khi chạy, ghi dự đoán:

- Mỗi bản ra bao nhiêu dòng?
- Với bản `ON`, đổi `count(t.id)` thành `count(*)` thì user không gửi hiện số mấy?

```sql
select u.id,
       array_agg(w.id) as cac_vi,
       count(t.id)     as so_gd
from users u
left join wallets w on w.user_id = u.id
left join transactions t on t.from_wallet_id = w.id and t.created_at >= '2026-10-01' and t.created_at < '2026-11-01'
group by u.id
order by u.id
```

```sql
select u.id,
       array_agg(w.id) as cac_vi,
       count(t.id)     as so_gd
from users u
left join wallets w on w.user_id = u.id
left join transactions t on t.from_wallet_id = w.id
where t.created_at >= '2026-10-01' and t.created_at < '2026-11-01'
group by u.id
order by u.id
```

### 9. [Lab: CTE] Tìm user có gửi trong tháng 9 nhưng không gửi trong tháng 10. Cột: user_id, so_gd_thang_9

Viết bằng hai CTE, một cho mỗi tháng.

```sql
with so_gd_thang_09 as (
    select u.id as user_id, count(t.id) as tong_gd
    from users u
    join wallets w on w.user_id = u.id
    join transactions t on t.from_wallet_id = w.id
    where t.created_at >= '2026-09-01' and t.created_at < '2026-10-01'
    group by u.id
    having count(t.id) > 0
),
   so_gd_thang_10 as (
   select u.id as user_id
    from users u
    join wallets w on w.user_id = u.id
    join transactions t on t.from_wallet_id = w.id
    where t.created_at >= '2026-10-01' and t.created_at < '2026-11-01'
    group by u.id
    having count(t.id) > 0
   )

select t09.user_id, t09.tong_gd
from so_gd_thang_09 t09
left join so_gd_thang_10 t10 on t10.user_id = t09.user_id
where t10.user_id is null
```

- Gom lại

```sql
select w.user_id,
       count(*) filter (where t.created_at < '2026-10-01') as tong_gd
from wallets w
join transactions t on t.from_wallet_id = w.id
where t.created_at >= '2026-09-01' and t.created_at < '2026-11-01'
group by w.user_id
having count(*) filter (where t.created_at <  '2026-10-01') > 0
   and count(*) filter (where t.created_at >= '2026-10-01') = 0;
```

### 10. Bẫy JOIN nhân dòng: với mọi user trong tháng 10, tính số giao dịch gửi, số giao dịch nhận, tổng gửi và tổng nhận

Viết hai bản:

- Bản nhanh: `LEFT JOIN transactions` hai lần trong cùng một query.
- Bản đúng: tính gửi và nhận riêng trong hai CTE rồi mới JOIN.

Cộng toàn bộ cột số giao dịch gửi của mỗi bản rồi so sánh, sau đó giải thích vì sao bản nhanh sai.

```sql
with gui as(
select w.user_id,
       count(*)      as so_gui,
       sum(t.amount) as tong_gui
from wallets w
join transactions t on t.from_wallet_id = w.id
where t.created_at >= '2026-10-01' and t.created_at < '2026-11-01'
group by w.user_id
),
nhan as (
select w.user_id,
       count(*)      as so_nhan,
       sum(t.amount) as tong_nhan
from wallets w
join transactions t on t.to_wallet_id = w.id
where t.created_at >= '2026-10-01' and t.created_at < '2026-11-01'
group by w.user_id
)

select u.id, u.name,
    COALESCE(g.so_gui, 0) as so_gui,
    COALESCE(n.so_nhan, 0) as so_nhan,
    COALESCE(g.tong_gui, 0) as tong_gui,
    COALESCE(n.tong_nhan, 0) as tong_nhan
from users u
left join gui g on g.user_id = u.id
left join nhan n on n.user_id = u.id
order by u.id
limit 100
```

- Thử nhanh

```sql
select sum(so_gui), sum(so_nhan)
from (
  select u.id, count(g.id) as so_gui, count(n.id) as so_nhan
  from users u
  left join wallets w on w.user_id = u.id
  left join transactions g on g.from_wallet_id = w.id
    and g.created_at >= '2026-10-01' and g.created_at < '2026-11-01'
  left join transactions n on n.to_wallet_id = w.id
    and n.created_at >= '2026-10-01' and n.created_at < '2026-11-01'
  group by u.id
) x;
```

---

## Số để đối chiếu (chỉ xem sau khi làm xong)

Đáp án mẫu chạy trên `mini_wallet` ngày 25/11/2026, sau khi seed lại tới hết tháng 11. Tháng 10 có 17.933 giao dịch.

| Đề  | Kết quả đúng                                                                                                                                                                      | Số của bản sai hay gặp                                                                                                   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 1   | Dòng đầu `id` 68142, `amount` 171.882.000. Tháng 10 có 17.933 giao dịch                                                                                                           | Dùng `>` thay `>=`: 17.918 (mất 15 giao dịch lúc 00:00 01/10). Dùng `<=` ở mốc cuối: 17.943                              |
| 2   | USD: 2.807 ví, tổng 5.015.519,82, TB 1.786,79. VND: 8.900 ví, tổng 119.932.328.000, TB 13.475.542,47                                                                              |                                                                                                                          |
| 3   | 10.556 dòng (user, currency). Đầu bảng: user 9022 `Phạm Long`, VND, 277.854.000                                                                                                   | Thêm `w.balance` vào GROUP BY: 11.533 dòng. Gom theo `u.name`: 386 dòng                                                  |
| 4   | Dòng đầu: giao dịch 68142, `user6598@example.com` gửi `user5812@example.com`                                                                                                      | ON `ws.user_id = t.from_wallet_id`: tháng 10 ra 19.121 dòng thay vì 17.933 (vừa mất dòng vừa nhân dòng), email sai người |
| 5   | Đầu bảng: user 1915 `Phạm Khoa`, 129 giao dịch. Hạng 10: user 3174 `Trần Ngọc`, 81 giao dịch (đồng hạng với 3578). Top 10 có hai user khác nhau cùng tên `Bùi Nam` (3276 và 1763) | GROUP BY `u.name`: hai `Bùi Nam` gộp thành một dòng                                                                      |
| 6   | 318 user. Bỏ điều kiện `amount` thì 618 user                                                                                                                                      |                                                                                                                          |
| 7   | a. 4.107 user (gồm 849 user không có ví). b. 4.544 user                                                                                                                           | a. Đi từ `wallets` INNER JOIN `users`: 4.403, vì user 2 ví mà chỉ một ví gửi vẫn bị tính, còn user không ví thì mất      |
| 8   | Bản `ON`: 10.000 dòng, 6.902 user có số 0                                                                                                                                         | Bản `WHERE`: 3.098 dòng. `count(*)` thay `count(t.id)`: user không gửi hiện 1, 2 hoặc 3 (bằng số ví), không phải 0       |
| 9   | 874 user, trong tổng số 2.554 user có gửi ở tháng 9                                                                                                                               |                                                                                                                          |
| 10  | Bản đúng: tổng gửi 17.933, tổng nhận 17.933                                                                                                                                       | Bản nhanh: gửi 23.724, nhận 30.437. Cả hai bản đều 10.000 dòng, nên nhìn số dòng không phát hiện được lỗi                |

Khớp số chưa chắc đã đúng: một query sai vẫn có thể ra số trùng. Làm xong, dán query và phần tự giải thích của đề 3, 6, 8, 10 để chấm, rồi mới chạy `EXPLAIN ANALYZE` cho 5 query **[Lab]** (đề 3, 5, 6, 7, 9).
