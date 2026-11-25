import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';
import {
  calculatePlacementChance,
  getPlacementCategory,
  getPlacementColor,
} from './riskCalculator';

/**
 * Tercih listesini PDF olarak dışa aktarır ve paylaşım ekranını açar.
 * @param {Array} preferences - Tercih listesi verileri
 * @param {number|null} userRank - Kullanıcının başarı sırası
 * @param {object} summary - Tercih özeti (total, guvenli, olasi, riskli, cokRiskli, veriYok)
 */
export async function exportPreferenceListToPDF(preferences, userRank, summary) {
  if (!preferences || preferences.length === 0) {
    Alert.alert('Hata', 'Dışa aktarılacak tercih bulunmamaktadır.');
    return;
  }

  try {
    const rowsHtml = preferences.map((item, index) => {
      let chanceText = '-';
      let chanceColor = '#64748b';
      let category = 'Veri Yok';

      if (item.data_status === 'no_placement') {
        category = 'Veri Yok';
      } else if (item.success_rank && userRank) {
        const chance = parseFloat(calculatePlacementChance(userRank, item.success_rank));
        chanceText = `%${chance.toFixed(2)}`;
        category = getPlacementCategory(chance);

        // Kategoriye göre renk belirleme
        if (category === 'Güvenli') chanceColor = '#10b981';
        else if (category === 'Olası') chanceColor = '#f59e0b';
        else if (category === 'Riskli') chanceColor = '#ef4444';
        else if (category === 'Çok Riskli') chanceColor = '#b91c1c';
      }

      const rankFormatted = item.success_rank
        ? new Intl.NumberFormat('tr-TR').format(item.success_rank)
        : 'Veri Yok';

      const scoreFormatted = item.base_score
        ? item.base_score.toFixed(2)
        : 'Veri Yok';

      return `
        <tr>
          <td style="text-align: center; font-weight: bold; font-size: 14px;">${item.rank_order}</td>
          <td>
            <div style="font-weight: bold; color: #1e293b;">${item.university_name}</div>
            <div style="font-size: 11px; color: #64748b; margin-top: 2px;">
              ${item.program_name}
              <span style="background-color: #f1f5f9; padding: 2px 4px; border-radius: 3px; font-size: 9px; font-weight: bold;">
                ${item.score_type}
              </span>
            </div>
            <div style="font-size: 10px; color: #94a3b8; margin-top: 1px;">
              ${item.city} | ${item.scholarship_type || '-'} | ${item.language || '-'}
            </div>
          </td>
          <td style="text-align: right; white-space: nowrap;">${rankFormatted}</td>
          <td style="text-align: right; white-space: nowrap;">${scoreFormatted}</td>
          <td style="text-align: center; white-space: nowrap;">
            <span style="background-color: ${chanceColor}15; color: ${chanceColor}; padding: 4px 8px; border-radius: 12px; font-size: 11px; font-weight: bold;">
              ${category} (${chanceText})
            </span>
          </td>
        </tr>
      `;
    }).join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>YKS Tercih Listesi</title>
          <style>
            body {
              font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
              color: #334155;
              margin: 0;
              padding: 30px;
              font-size: 12px;
            }
            .header-container {
              display: flex;
              justify-content: space-between;
              align-items: center;
              border-bottom: 2px solid #3b82f6;
              padding-bottom: 15px;
              margin-bottom: 20px;
            }
            .title {
              font-size: 24px;
              font-weight: bold;
              color: #1e3a8a;
              margin: 0;
            }
            .subtitle {
              font-size: 12px;
              color: #64748b;
              margin-top: 5px;
            }
            .info-box {
              background-color: #eff6ff;
              border-left: 4px solid #3b82f6;
              padding: 10px 15px;
              border-radius: 4px;
              margin-bottom: 20px;
            }
            .info-box p {
              margin: 4px 0;
              font-size: 13px;
            }
            .summary-cards {
              display: flex;
              gap: 10px;
              margin-bottom: 25px;
            }
            .card {
              flex: 1;
              background-color: #f8fafc;
              border: 1px solid #e2e8f0;
              border-radius: 6px;
              padding: 10px;
              text-align: center;
            }
            .card-title {
              font-size: 10px;
              text-transform: uppercase;
              color: #64748b;
              margin-bottom: 5px;
              font-weight: bold;
            }
            .card-value {
              font-size: 18px;
              font-weight: bold;
              color: #0f172a;
            }
            .card.total { border-top: 3px solid #3b82f6; }
            .card.guvenli { border-top: 3px solid #10b981; }
            .card.olasi { border-top: 3px solid #f59e0b; }
            .card.riskli { border-top: 3px solid #ef4444; }

            table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 30px;
            }
            th {
              background-color: #f1f5f9;
              color: #475569;
              font-weight: bold;
              text-align: left;
              padding: 10px;
              border-bottom: 2px solid #cbd5e1;
              font-size: 11px;
              text-transform: uppercase;
            }
            td {
              padding: 10px;
              border-bottom: 1px solid #e2e8f0;
              vertical-align: middle;
            }
            tr:nth-child(even) {
              background-color: #fafafa;
            }
            .footer {
              text-align: center;
              color: #94a3b8;
              font-size: 10px;
              margin-top: 40px;
              border-top: 1px solid #e2e8f0;
              padding-top: 15px;
            }
          </style>
        </head>
        <body>
          <div class="header-container">
            <div>
              <h1 class="title">YKS Tercih Simülasyonu</h1>
              <div class="subtitle">Sentetik demo verisi · Kişisel Tercih Sıralama Raporu</div>
            </div>
            <div style="text-align: right; color: #64748b; font-size: 11px;">
              Tarih: ${new Date().toLocaleDateString('tr-TR')}<br>
              Oluşturan: Tercih Asistanı Mobil
            </div>
          </div>

          <div class="info-box">
            <p><strong>Benim Başarı Sıram:</strong> ${userRank ? new Intl.NumberFormat('tr-TR').format(userRank) : 'Girilmedi'}</p>
          </div>

          <div class="summary-cards">
            <div class="card total">
              <div class="card-title">Toplam Tercih</div>
              <div class="card-value">${summary.total}</div>
            </div>
            <div class="card guvenli">
              <div class="card-title">Güvenli</div>
              <div class="card-value">${summary.guvenli}</div>
            </div>
            <div class="card olasi">
              <div class="card-title">Olası</div>
              <div class="card-value">${summary.olasi}</div>
            </div>
            <div class="card riskli">
              <div class="card-title">Riskli / Çok Riskli</div>
              <div class="card-value">${summary.riskli + summary.cokRiskli}</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 5%; text-align: center;">Sıra</th>
                <th style="width: 50%;">Üniversite ve Program Detayı</th>
                <th style="width: 15%; text-align: right;">Taban Sıralama</th>
                <th style="width: 12%; text-align: right;">Taban Puan</th>
                <th style="width: 18%; text-align: center;">Yerleşme Durumu</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>

          <div class="footer">
            Bu rapor YKS Tercih Asistanı uygulaması tarafından üretilmiştir. Tercih tutarlılığı ve yerleşme ihtimalleri tahmini verilere dayanmaktadır. Resmi yerleştirmeler ÖSYM sorumluluğundadır.
          </div>
        </body>
      </html>
    `;

    const { uri } = await Print.printToFileAsync({ html: htmlContent });

    // PDF Paylaşım ekranını aç
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'YKS Tercih Listemi Paylaş',
        UTI: 'com.adobe.pdf',
      });
    } else {
      Alert.alert('Hata', 'Paylaşım bu cihazda kullanılamıyor.');
    }
  } catch (error) {
    console.error('PDF oluşturma/paylaşma hatası:', error);
    Alert.alert('Hata', 'PDF dosyası oluşturulurken bir sorun oluştu.');
  }
}
