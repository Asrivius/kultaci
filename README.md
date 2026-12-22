# Kül Tacı

Karanlık ortaçağda geçen, tarayıcıda çalışan 3D mermi cehennemi ve hayatta kalma oyunu. Bütün modeller, ikonlar ve sesler kodla üretilir; dış görsel ya da ses dosyası yoktur.

## Oynamak
`oyun\KulTaci.html` dosyasına çift tıkla. Kurulum ve internet gerekmez (Edge ya da Chrome).

| Tuş | İş |
|---|---|
| W A S D | Yürü |
| Fare | Kamerayı çevir |
| Shift / sağ tık | İleri atıl (o an hasar almazsın) |
| Boşluk | Zıpla, mermilerin üstünden geç |
| 1 2 3, R | Kart seç, kartları değiştir |
| Esc | Duraklat |
| Oyun kolu | Sol çubuk yürü, sağ çubuk bak, A zıpla / seç, B ya da RB atıl, Y kart değiştir, Start duraklat |

## Klasörler
| Yer | İçinde |
|---|---|
| `oyun/` | Oynanacak tek dosya (`npm run build` üretir) |
| `src/data/` | Silah, düşman, özellik ve bölüm sayıları. **Denge buradan ayarlanır** |
| `src/sim/` | Oyun kuralları. Çizim bilmez, tarayıcısız test edilir |
| `src/view/` | Three.js ile çizim: modeller, dünya, efektler |
| `src/ui/`, `src/i18n/` | Göstergeler, menüler, ikonlar; Türkçe ve İngilizce metinler |
| `src/core/` | Ses, kayıt, girdi, rastgele sayı |
| `tests/`, `scripts/` | Birim testleri; paketleme, tarayıcı testi, denge botu |
| `docs/` | Plan, kütüphane lisansı; `gorsel/` içinde duvar kâğıdı (oyunda kullanılmaz) |

## Geliştirmek
- `npm install` (ilk sefer), sonra `npm run check`: tip denetimi, testler, paketleme, tarayıcı testi
- `npm run balance -- 24`: bot 24 oyun oynar, kazanma oranını ve silah güçlerini yazar
