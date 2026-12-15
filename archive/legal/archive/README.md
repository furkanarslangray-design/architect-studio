# Hukuki Metin Arşivi — Architect Studio

**Sürüm 1.0 · Yürürlük tarihi: ⟨DOLDUR: yürürlük tarihi⟩**

Bu klasör, geçmiş hukuki metinlerin nasıl saklandığını anlatır. Amaç: bir kullanıcı hangi
sürümü kabul ettiyse o sürümü gösterebilmek. Bir metin değiştiğinde eski sürüm silinmez.

## 1. Adlandırma

| Parça | Kural |
|---|---|
| Klasör | `legal/archive/<YYYY-MM-DD>/` — sürümün yürürlüğe girdiği tarih |
| Dosya adı | kaynak dosyanın adı, değişmeden (`terms-of-service.tr.md`, `privacy-notice.en.md`, …) |
| İçerik | değişmeden kopyalanan eski metin; içindeki sürüm numarası ve yürürlük tarihi korunur |

Örnek:

```text
legal/archive/2026-12-14/terms-of-service.tr.md
legal/archive/2026-12-14/privacy-notice.en.md
```

## 2. Bir sürümü arşive alma

1. Yeni metni hazırla: sürüm numarasını artır, yürürlük tarihini yaz, "son güncelleme"
   satırını güncelle.
2. Eski metni, yeni metin yürürlüğe girmeden **önce** `legal/archive/<eski yürürlük tarihi>/`
   altına değişmeden kopyala.
3. Bu dosyadaki tabloya bir satır ekle: dosya, sürüm, yürürlük tarihi, arşiv yolu, değişikliğin
   sebebi.
4. Tek commit'te gönder; commit mesajında eski ve yeni sürüm numaralarını yaz.

## 3. Kayıt

| Dosya | Sürüm | Yürürlük tarihi | Arşiv yolu | Not |
|---|---|---|---|---|
| — | — | — | — | Henüz arşivlenmiş sürüm yok; 1.0 ilk sürümdür |

## 4. Kurallar

4.1 Arşivdeki metin **düzenlenmez**. Yazım hatası düzeltilmez; düzeltme yeni sürüm olur.

4.2 Bağlantılar arşiv metnine değil, her zaman güncel metne verilir. Eski metne bağlantı
yalnız bir kullanıcının kabul ettiği sürümü göstermek için verilir.

4.3 Arşiv, `check:links` kapsamındadır: içindeki bağlantılar da kırık olmamalıdır.

4.4 Metinler Git geçmişinde de durur; klasör, geçmişi okumayı gerektirmeden sürüm
gösterebilmek için vardır.

4.5 Kişisel veri içeren bir başvuru yazışması arşive konmaz; yalnız yayımlanan metinler
saklanır.

## 5. Kaynaklar ve durum

| Bilgi | Değer |
|---|---|
| Dayanak | KVKK m.10 ve GDPR md.13 şeffaflık yükümlülüğü; sözleşmenin tarafına kabul ettiği metni gösterebilmek. Kaynak metin uyarlanmadı |
| Son kontrol | 2026-12-14 |
| Durum | **taslak — hukukçu onayı bekliyor**. Hukuki danışmanlık değildir. |
| İlgili metinler | [legal/README.md](../README.md), [kullanım koşulları](../terms-of-service.tr.md) |

*Son güncelleme: 2026-12-14.*
