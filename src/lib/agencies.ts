// Agency short names and logos. No imports, so the prerender script can load it.

const AGENCY_SHORT: Record<string, string> = {
  "Kementerian Kesehatan": "Kemenkes",
  "Kementerian Kehutanan": "Kemenhut",
  "Kementerian Agama": "Kemenag",
  "Kementerian Pendidikan Dasar dan Menengah": "Kemendikdasmen",
  "Kementerian Pertanian": "Kementan",
  "Kepolisian Negara": "Polri",
  "Kementerian Imigrasi dan Pemasyarakatan": "Imipas",
  "Kementerian Keuangan": "Kemenkeu",
  "Kementerian Kelautan dan Perikanan": "KKP",
  "Kementerian Hukum": "Kemenkum",
  "Kementerian Hak Asasi Manusia": "KemenHAM",
  "Kementerian Koperasi": "Kemenkop",
  "Kementerian Luar Negeri": "Kemlu",
  "Kementerian Kependudukan Dan Pembangunan Keluarga/Badan Kependudukan Dan Keluarga Berencana Nasional": "Kemendukbangga/BKKBN",
  "Badan Pengawasan Keuangan dan Pembangunan": "BPKP",
  "Badan Pemeriksa Keuangan": "BPK",
  "Badan Pusat Statistik": "BPS",
  "Badan Siber dan Sandi Negara": "BSSN",
  "Badan Intelijen Negara": "BIN",
  "Badan Gizi Nasional": "BGN",
  "Kejaksaan Republik Indonesia": "Kejaksaan",
  "Mahkamah Agung RI": "Mahkamah Agung",
}

export function agencyShort(name: string) {
  return AGENCY_SHORT[name] ?? name
}

const AGENCY_LOGO: Record<string, string> = {
  "Badan Gizi Nasional": "logo_badan_gizi_nasional_bgn.webp",
  "Badan Intelijen Negara": "logo_badan_intelijen_negara_bin.webp",
  "Badan Pemeriksa Keuangan": "logo_badan_pemeriksa_keuangan_bpk.webp",
  "Badan Pengawasan Keuangan dan Pembangunan": "logo_badan_pengawasan_keuangan_dan_pembangunan_bpkp.webp",
  "Badan Pusat Statistik": "logo_badan_pusat_statistik_bps.webp",
  "Badan Siber dan Sandi Negara": "logo_badan_siber_dan_sandi_negara_bssn.webp",
  "Kejaksaan Republik Indonesia": "logo_kejaksaan_agung_kejagung.webp",
  "Kementerian Agama": "logo_kementerian_agama_kemenag.webp",
  "Kementerian Hak Asasi Manusia": "logo_kementerian_hak_asasi_manusia_kemenham.webp",
  "Kementerian Hukum": "logo_kementerian_hukum_kemenkum.webp",
  "Kementerian Imigrasi dan Pemasyarakatan": "logo_kementerian_imigrasi_dan_pemasyarakatan_kemenimipas.webp",
  "Kementerian Kehutanan": "logo_kementerian_kehutanan_kemenhut.webp",
  "Kementerian Kelautan dan Perikanan": "logo_kementerian_kelautan_dan_perikanan_kkp.webp",
  "Kementerian Kependudukan Dan Pembangunan Keluarga/Badan Kependudukan Dan Keluarga Berencana Nasional": "logo_kementerian_kependudukan_dan_pembangunan_keluarga_kemendukbangga.webp",
  "Kementerian Kesehatan": "logo_kementerian_kesehatan_kemenkes.webp",
  "Kementerian Keuangan": "logo_kementerian_keuangan_kemenkeu.webp",
  "Kementerian Koperasi": "logo_kementerian_koperasi_kemenkop.webp",
  "Kementerian Luar Negeri": "logo_kementerian_luar_negeri_kemlu.webp",
  "Kementerian Pendidikan Dasar dan Menengah": "logo_kementerian_pendidikan_dasar_dan_menengah_kemendikdasmen.webp",
  "Kementerian Pertanian": "logo_kementerian_pertanian_kementan.webp",
  "Kepolisian Negara": "logo_kepolisian_negara_republik_indonesia_polri.webp",
  "Mahkamah Agung RI": "logo_mahkamah_agung_ma.webp"
}

export function agencyLogo(name: string) {
  const file = AGENCY_LOGO[name]
  return file ? `/logos/${file}` : null
}
