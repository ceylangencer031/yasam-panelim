# Supabase Ücretsiz Veritabanı Kurulum Rehberi (Adım Adım)

Bu adımlar tamamen **ücretsizdir** ve kredi kartı gerektirmez.

## Adım 1: Ücretsiz Supabase Hesabı Açın
1. Tarayıcınızda https://supabase.com adresine gidin.
2. **Start your project** butonuna tıklayın ve **GitHub** veya e-posta adresinizle ücretsiz hesap açın.
3. **New Project** butonuna basın:
   - **Name:** `yasam-panelim`
   - **Database Password:** Güçlü bir şifre belirleyin (bir yere not alın, uygulamada gerekmez ama panelde yönetim için lazım olur).
   - **Region:** Size en yakın Avrupa bölgesini seçin (ör. `Central EU (Frankfurt)`).
   - **Plan:** `Free - $0/month` seçili olduğundan emin olun.
4. **Create new project** butonuna tıklayın ve yaklaşık 1–2 dakika kurulumun bitmesini bekleyin.

## Adım 2: Veritabanı Tablolarını ve Güvenlik Kurallarını Oluşturun
1. Sol menüden **SQL Editor** sekmesine tıklayın.
2. **New query** butonuna basın.
3. Projemizdeki `supabase/migrations/0001_initial_schema.sql` dosyasının tüm içeriğini kopyalayıp editöre yapıştırın.
4. Sağ alttaki **Run** butonuna basın.
5. Altta **"Success. No rows returned"** mesajını gördüğünüzde tüm tablolar ve güvenlik kuralları kurulmuş demektir!

## Adım 3: Bağlantı Anahtarlarını Alın
1. Sol menüden **Project Settings** (dişli çark ikonu) -> **API** bölümüne girin.
2. Şu 2 bilgiyi kopyalayın:
   - **Project URL** (`https://xxxx.supabase.co` şeklindedir) -> `.env.local` içinde `NEXT_PUBLIC_SUPABASE_URL`
   - **Project API keys -> `anon` `public`** -> `.env.local` içinde `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - (İsteğe bağlı ama önerilen) **`service_role` `secret`** -> `.env.local` içinde `SUPABASE_SERVICE_ROLE_KEY` (asla kimseyle paylaşmayın).
3. Proje klasöründe `.env.example` dosyasını `.env.local` adıyla kopyalayıp bu değerleri yapıştırın.

## Adım 4: Doğrulama
Uygulamayı başlattığınızda ana sayfadaki **Sistem Durumu** panelinde:
- **Supabase Ayarları:** Bağlı
- **Veritabanı Tabloları:** Hazır
şeklinde yeşil onayları göreceksiniz.
