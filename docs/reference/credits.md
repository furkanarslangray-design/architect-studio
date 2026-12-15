# Krediler (credits)

Krediler aylık kotanın **yanında** durur, yerine geçmez. Bir istek önce o ayın kotasından
düşer; kota dolduysa istek reddedilmez, kredi varsa krediden düşer. İkisi de yoksa istek
bugünkü gibi `402 payment_required` ile reddedilir ve `reason` alanı `credits_exhausted`
olur (`plan_required` ve kota dışındaki sınırlar değişmez).

## Kapsam ve maliyet

- Kredi kullanılabilen işlemler: `generate`, `chat`, `reverse`. Sandbox aylık kota/plan
  sınırında kalır; krediden harcanmaz.
- İşlem başına maliyet tek sabittir: `CREDIT_COSTS` (`packages/billing/src/credits.ts`).
  Bugün üç işlem için de `1` kredidir; değiştirmek için yalnız bu sabit güncellenir.
- Krediler yalnız elle/panelden yüklenir veya iade edilir; ödeme akışı (Polar) bu kapsamda
  değildir.

## Bakiye nasıl okunur

`GET /api/credits` çağıranın kiracısı için bakiyeyi döner:

```json
{ "balance": 3 }
```

Uç, `GET /api/me` gibi kimlik doğrulama ve kiracı kapsamı ister. Bakiye ayrı bir kolonda
tutulmaz; `credit_balance` tablosu yalnız hızlı okuma için önbellektir ve `credit_ledger`
toplamıyla aynı transaction'da güncellenir:

| Tablo | Alanlar | Not |
| --- | --- | --- |
| `credit_balance` | `user_id`, `balance`, `updated_at` | `balance >= 0` kontrolü; harcama koşullu `UPDATE ... WHERE balance >= cost` |
| `credit_ledger` | `id`, `user_id`, `delta`, `reason`, `operation`, `request_id`, `created_at` | `reason`: `grant`, `spend`, `refund`, `adjust`; `operation`: `generate`, `chat`, `reverse` |

Her iki tablo da `0007_credit_ledger.sql` migration'ıyla gelir ve `user_id` üzerinden RLS
(tenant izolasyonu) ile korunur. Harcama ile defter satırı aynı transaction'dadır; iki
paralel istek aynı krediyi harcayamaz.

## Hata ve log

- Kota dolu, kredi yetersiz: `402` gövdesi aynı kalır (`error`, `code`, `reason`, `plan`,
  `action`, `limit`, `used`, `resetsAt`, `upgrade`, `checkoutUrl`), yalnız `reason`
  `credits_exhausted` olur.
- Kota dolu, kredi yeterli: istek normal yanıtını döner; `record` başarılı çağrıyı deftere
  yazar.
- Kredi harcaması JSON log'a `event: "credit_spend"` ile düşer: `userId`, `tool`,
  `operation`, `creditsSpent`, `creditBalance`, `requestId`.
- Hukuk metinleri bu turda değiştirilmedi; kredi anlatımı ayrı turda güncellenecek.
