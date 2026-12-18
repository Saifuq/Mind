"""World Atlas Dataset (Countries + Major Cities) with ISO 3166-1 numeric IDs matching world-atlas TopoJSON."""

from typing import Dict, List, TypedDict


class CountryRecord(TypedDict):
    iso_num: str
    iso2: str
    iso3: str
    name: str
    capital: str
    region: str
    subregion: str
    lat: float
    lon: float
    population: int
    area_km2: float
    gdp_billion_usd: float
    hdi: float
    currency: str
    timezone: str
    languages: str
    calling_code: str


class CityRecord(TypedDict):
    name: str
    country: str
    lat: float
    lon: float
    population_metro: int
    timezone: str


COUNTRIES: List[CountryRecord] = [
    {"iso_num": "356", "iso2": "IN", "iso3": "IND", "name": "India", "capital": "New Delhi", "region": "Asia", "subregion": "South Asia", "lat": 20.5937, "lon": 78.9629, "population": 1441719852, "area_km2": 3287263, "gdp_billion_usd": 3937.0, "hdi": 0.644, "currency": "Indian Rupee (INR)", "timezone": "UTC+05:30", "languages": "Hindi, English, 22 scheduled", "calling_code": "+91"},
    {"iso_num": "840", "iso2": "US", "iso3": "USA", "name": "United States", "capital": "Washington, D.C.", "region": "Americas", "subregion": "North America", "lat": 37.0902, "lon": -95.7129, "population": 341814420, "area_km2": 9833517, "gdp_billion_usd": 28781.0, "hdi": 0.927, "currency": "US Dollar (USD)", "timezone": "UTC-05:00 to UTC-10:00", "languages": "English, Spanish", "calling_code": "+1"},
    {"iso_num": "156", "iso2": "CN", "iso3": "CHN", "name": "China", "capital": "Beijing", "region": "Asia", "subregion": "East Asia", "lat": 35.8617, "lon": 104.1954, "population": 1425178782, "area_km2": 9596961, "gdp_billion_usd": 18532.0, "hdi": 0.788, "currency": "Renminbi / Yuan (CNY)", "timezone": "UTC+08:00", "languages": "Mandarin Chinese", "calling_code": "+86"},
    {"iso_num": "392", "iso2": "JP", "iso3": "JPN", "name": "Japan", "capital": "Tokyo", "region": "Asia", "subregion": "East Asia", "lat": 36.2048, "lon": 138.2529, "population": 122631432, "area_km2": 377975, "gdp_billion_usd": 4110.0, "hdi": 0.920, "currency": "Japanese Yen (JPY)", "timezone": "UTC+09:00", "languages": "Japanese", "calling_code": "+81"},
    {"iso_num": "276", "iso2": "DE", "iso3": "DEU", "name": "Germany", "capital": "Berlin", "region": "Europe", "subregion": "Western Europe", "lat": 51.1657, "lon": 10.4515, "population": 83252474, "area_km2": 357588, "gdp_billion_usd": 4591.0, "hdi": 0.950, "currency": "Euro (EUR)", "timezone": "UTC+01:00", "languages": "German", "calling_code": "+49"},
    {"iso_num": "826", "iso2": "GB", "iso3": "GBR", "name": "United Kingdom", "capital": "London", "region": "Europe", "subregion": "Northern Europe", "lat": 55.3781, "lon": -3.4360, "population": 67961439, "area_km2": 243610, "gdp_billion_usd": 3495.0, "hdi": 0.940, "currency": "Pound Sterling (GBP)", "timezone": "UTC+00:00", "languages": "English", "calling_code": "+44"},
    {"iso_num": "250", "iso2": "FR", "iso3": "FRA", "name": "France", "capital": "Paris", "region": "Europe", "subregion": "Western Europe", "lat": 46.2276, "lon": 2.2137, "population": 64881830, "area_km2": 551695, "gdp_billion_usd": 3130.0, "hdi": 0.910, "currency": "Euro (EUR)", "timezone": "UTC+01:00", "languages": "French", "calling_code": "+33"},
    {"iso_num": "076", "iso2": "BR", "iso3": "BRA", "name": "Brazil", "capital": "Brasilia", "region": "Americas", "subregion": "South America", "lat": -14.2350, "lon": -51.9253, "population": 217637297, "area_km2": 8515767, "gdp_billion_usd": 2331.0, "hdi": 0.760, "currency": "Brazilian Real (BRL)", "timezone": "UTC-03:00", "languages": "Portuguese", "calling_code": "+55"},
    {"iso_num": "124", "iso2": "CA", "iso3": "CAN", "name": "Canada", "capital": "Ottawa", "region": "Americas", "subregion": "North America", "lat": 56.1304, "lon": -106.3468, "population": 39107046, "area_km2": 9984670, "gdp_billion_usd": 2242.0, "hdi": 0.935, "currency": "Canadian Dollar (CAD)", "timezone": "UTC-03:30 to UTC-08:00", "languages": "English, French", "calling_code": "+1"},
    {"iso_num": "036", "iso2": "AU", "iso3": "AUS", "name": "Australia", "capital": "Canberra", "region": "Oceania", "subregion": "Australia & NZ", "lat": -25.2744, "lon": 133.7751, "population": 26699482, "area_km2": 7692024, "gdp_billion_usd": 1790.0, "hdi": 0.946, "currency": "Australian Dollar (AUD)", "timezone": "UTC+08:00 to UTC+10:00", "languages": "English", "calling_code": "+61"},
    {"iso_num": "410", "iso2": "KR", "iso3": "KOR", "name": "South Korea", "capital": "Seoul", "region": "Asia", "subregion": "East Asia", "lat": 35.9078, "lon": 127.7669, "population": 51741963, "area_km2": 100210, "gdp_billion_usd": 1760.0, "hdi": 0.929, "currency": "South Korean Won (KRW)", "timezone": "UTC+09:00", "languages": "Korean", "calling_code": "+82"},
    {"iso_num": "380", "iso2": "IT", "iso3": "ITA", "name": "Italy", "capital": "Rome", "region": "Europe", "subregion": "Southern Europe", "lat": 41.8719, "lon": 12.5674, "population": 58697744, "area_km2": 301340, "gdp_billion_usd": 2328.0, "hdi": 0.906, "currency": "Euro (EUR)", "timezone": "UTC+01:00", "languages": "Italian", "calling_code": "+39"},
    {"iso_num": "724", "iso2": "ES", "iso3": "ESP", "name": "Spain", "capital": "Madrid", "region": "Europe", "subregion": "Southern Europe", "lat": 40.4637, "lon": -3.7492, "population": 47473373, "area_km2": 505992, "gdp_billion_usd": 1647.0, "hdi": 0.911, "currency": "Euro (EUR)", "timezone": "UTC+01:00", "languages": "Spanish", "calling_code": "+34"},
    {"iso_num": "643", "iso2": "RU", "iso3": "RUS", "name": "Russia", "capital": "Moscow", "region": "Europe/Asia", "subregion": "Eastern Europe", "lat": 61.5240, "lon": 105.3188, "population": 143957079, "area_km2": 17098246, "gdp_billion_usd": 2056.0, "hdi": 0.821, "currency": "Russian Ruble (RUB)", "timezone": "UTC+02:00 to UTC+12:00", "languages": "Russian", "calling_code": "+7"},
    {"iso_num": "484", "iso2": "MX", "iso3": "MEX", "name": "Mexico", "capital": "Mexico City", "region": "Americas", "subregion": "North America", "lat": 23.6345, "lon": -102.5528, "population": 129388467, "area_km2": 1964375, "gdp_billion_usd": 2017.0, "hdi": 0.781, "currency": "Mexican Peso (MXN)", "timezone": "UTC-06:00", "languages": "Spanish", "calling_code": "+52"},
    {"iso_num": "360", "iso2": "ID", "iso3": "IDN", "name": "Indonesia", "capital": "Jakarta", "region": "Asia", "subregion": "Southeast Asia", "lat": -0.7893, "lon": 113.9213, "population": 279798049, "area_km2": 1904569, "gdp_billion_usd": 1475.0, "hdi": 0.713, "currency": "Indonesian Rupiah (IDR)", "timezone": "UTC+07:00 to UTC+09:00", "languages": "Indonesian", "calling_code": "+62"},
    {"iso_num": "756", "iso2": "CH", "iso3": "CHE", "name": "Switzerland", "capital": "Bern", "region": "Europe", "subregion": "Western Europe", "lat": 46.8182, "lon": 8.2275, "population": 8851431, "area_km2": 41284, "gdp_billion_usd": 938.0, "hdi": 0.967, "currency": "Swiss Franc (CHF)", "timezone": "UTC+01:00", "languages": "German, French, Italian, Romansh", "calling_code": "+41"},
    {"iso_num": "578", "iso2": "NO", "iso3": "NOR", "name": "Norway", "capital": "Oslo", "region": "Europe", "subregion": "Northern Europe", "lat": 60.4720, "lon": 8.4689, "population": 5514477, "area_km2": 385207, "gdp_billion_usd": 526.0, "hdi": 0.966, "currency": "Norwegian Krone (NOK)", "timezone": "UTC+01:00", "languages": "Norwegian", "calling_code": "+47"},
    {"iso_num": "752", "iso2": "SE", "iso3": "SWE", "name": "Sweden", "capital": "Stockholm", "region": "Europe", "subregion": "Northern Europe", "lat": 60.1282, "lon": 18.6435, "population": 10673669, "area_km2": 450295, "gdp_billion_usd": 623.0, "hdi": 0.952, "currency": "Swedish Krona (SEK)", "timezone": "UTC+01:00", "languages": "Swedish", "calling_code": "+46"},
    {"iso_num": "528", "iso2": "NL", "iso3": "NLD", "name": "Netherlands", "capital": "Amsterdam", "region": "Europe", "subregion": "Western Europe", "lat": 52.1326, "lon": 5.2913, "population": 17671125, "area_km2": 41850, "gdp_billion_usd": 1142.0, "hdi": 0.946, "currency": "Euro (EUR)", "timezone": "UTC+01:00", "languages": "Dutch", "calling_code": "+31"},
    {"iso_num": "702", "iso2": "SG", "iso3": "SGP", "name": "Singapore", "capital": "Singapore", "region": "Asia", "subregion": "Southeast Asia", "lat": 1.3521, "lon": 103.8198, "population": 6052709, "area_km2": 734, "gdp_billion_usd": 525.0, "hdi": 0.949, "currency": "Singapore Dollar (SGD)", "timezone": "UTC+08:00", "languages": "English, Malay, Mandarin, Tamil", "calling_code": "+65"},
    {"iso_num": "784", "iso2": "AE", "iso3": "ARE", "name": "United Arab Emirates", "capital": "Abu Dhabi", "region": "Asia", "subregion": "Western Asia", "lat": 23.4241, "lon": 53.8478, "population": 9591853, "area_km2": 83600, "gdp_billion_usd": 527.0, "hdi": 0.937, "currency": "UAE Dirham (AED)", "timezone": "UTC+04:00", "languages": "Arabic", "calling_code": "+971"},
    {"iso_num": "682", "iso2": "SA", "iso3": "SAU", "name": "Saudi Arabia", "capital": "Riyadh", "region": "Asia", "subregion": "Western Asia", "lat": 23.8859, "lon": 45.0792, "population": 37473929, "area_km2": 2149690, "gdp_billion_usd": 1106.0, "hdi": 0.875, "currency": "Saudi Riyal (SAR)", "timezone": "UTC+03:00", "languages": "Arabic", "calling_code": "+966"},
    {"iso_num": "792", "iso2": "TR", "iso3": "TUR", "name": "Turkey", "capital": "Ankara", "region": "Asia/Europe", "subregion": "Western Asia", "lat": 38.9637, "lon": 35.2433, "population": 86260417, "area_km2": 783562, "gdp_billion_usd": 1113.0, "hdi": 0.855, "currency": "Turkish Lira (TRY)", "timezone": "UTC+03:00", "languages": "Turkish", "calling_code": "+90"},
    {"iso_num": "818", "iso2": "EG", "iso3": "EGY", "name": "Egypt", "capital": "Cairo", "region": "Africa", "subregion": "Northern Africa", "lat": 26.8206, "lon": 30.8025, "population": 114484252, "area_km2": 1002450, "gdp_billion_usd": 347.0, "hdi": 0.728, "currency": "Egyptian Pound (EGP)", "timezone": "UTC+02:00", "languages": "Arabic", "calling_code": "+20"},
    {"iso_num": "566", "iso2": "NG", "iso3": "NGA", "name": "Nigeria", "capital": "Abuja", "region": "Africa", "subregion": "Western Africa", "lat": 9.0820, "lon": 8.6753, "population": 229152217, "area_km2": 923768, "gdp_billion_usd": 252.0, "hdi": 0.548, "currency": "Nigerian Naira (NGN)", "timezone": "UTC+01:00", "languages": "English, Hausa, Yoruba, Igbo", "calling_code": "+234"},
    {"iso_num": "710", "iso2": "ZA", "iso3": "ZAF", "name": "South Africa", "capital": "Pretoria", "region": "Africa", "subregion": "Southern Africa", "lat": -30.5595, "lon": 22.9375, "population": 61020221, "area_km2": 1221037, "gdp_billion_usd": 373.0, "hdi": 0.717, "currency": "South African Rand (ZAR)", "timezone": "UTC+02:00", "languages": "11 official incl. Zulu, Xhosa, English", "calling_code": "+27"},
    {"iso_num": "032", "iso2": "AR", "iso3": "ARG", "name": "Argentina", "capital": "Buenos Aires", "region": "Americas", "subregion": "South America", "lat": -38.4161, "lon": -63.6167, "population": 46057866, "area_km2": 2780400, "gdp_billion_usd": 604.0, "hdi": 0.849, "currency": "Argentine Peso (ARS)", "timezone": "UTC-03:00", "languages": "Spanish", "calling_code": "+54"},
    {"iso_num": "616", "iso2": "PL", "iso3": "POL", "name": "Poland", "capital": "Warsaw", "region": "Europe", "subregion": "Eastern Europe", "lat": 51.9194, "lon": 19.1451, "population": 40221726, "area_km2": 312696, "gdp_billion_usd": 844.0, "hdi": 0.881, "currency": "Polish Zloty (PLN)", "timezone": "UTC+01:00", "languages": "Polish", "calling_code": "+48"},
    {"iso_num": "376", "iso2": "IL", "iso3": "ISR", "name": "Israel", "capital": "Jerusalem", "region": "Asia", "subregion": "Western Asia", "lat": 31.0461, "lon": 34.8516, "population": 9311652, "area_km2": 20770, "gdp_billion_usd": 530.0, "hdi": 0.915, "currency": "Israeli New Shekel (ILS)", "timezone": "UTC+02:00", "languages": "Hebrew, Arabic", "calling_code": "+972"},
    {"iso_num": "586", "iso2": "PK", "iso3": "PAK", "name": "Pakistan", "capital": "Islamabad", "region": "Asia", "subregion": "South Asia", "lat": 30.3753, "lon": 69.3451, "population": 245209815, "area_km2": 881913, "gdp_billion_usd": 374.0, "hdi": 0.540, "currency": "Pakistani Rupee (PKR)", "timezone": "UTC+05:00", "languages": "Urdu, English", "calling_code": "+92"},
    {"iso_num": "050", "iso2": "BD", "iso3": "BGD", "name": "Bangladesh", "capital": "Dhaka", "region": "Asia", "subregion": "South Asia", "lat": 23.6850, "lon": 90.3563, "population": 174701211, "area_km2": 148460, "gdp_billion_usd": 455.0, "hdi": 0.670, "currency": "Bangladeshi Taka (BDT)", "timezone": "UTC+06:00", "languages": "Bengali", "calling_code": "+880"},
    {"iso_num": "704", "iso2": "VN", "iso3": "VNM", "name": "Vietnam", "capital": "Hanoi", "region": "Asia", "subregion": "Southeast Asia", "lat": 14.0583, "lon": 108.2772, "population": 99497680, "area_km2": 331212, "gdp_billion_usd": 465.0, "hdi": 0.726, "currency": "Vietnamese Dong (VND)", "timezone": "UTC+07:00", "languages": "Vietnamese", "calling_code": "+84"},
    {"iso_num": "764", "iso2": "TH", "iso3": "THA", "name": "Thailand", "capital": "Bangkok", "region": "Asia", "subregion": "Southeast Asia", "lat": 15.8700, "lon": 100.9925, "population": 71885799, "area_km2": 513120, "gdp_billion_usd": 548.0, "hdi": 0.803, "currency": "Thai Baht (THB)", "timezone": "UTC+07:00", "languages": "Thai", "calling_code": "+66"},
    {"iso_num": "554", "iso2": "NZ", "iso3": "NZL", "name": "New Zealand", "capital": "Wellington", "region": "Oceania", "subregion": "Australia & NZ", "lat": -40.9006, "lon": 174.8860, "population": 5269939, "area_km2": 268021, "gdp_billion_usd": 257.0, "hdi": 0.939, "currency": "New Zealand Dollar (NZD)", "timezone": "UTC+12:00", "languages": "English, Maori", "calling_code": "+64"},
    {"iso_num": "804", "iso2": "UA", "iso3": "UKR", "name": "Ukraine", "capital": "Kyiv", "region": "Europe", "subregion": "Eastern Europe", "lat": 48.3794, "lon": 31.1656, "population": 37937821, "area_km2": 603500, "gdp_billion_usd": 188.0, "hdi": 0.734, "currency": "Ukrainian Hryvnia (UAH)", "timezone": "UTC+02:00", "languages": "Ukrainian", "calling_code": "+380"},
    {"iso_num": "300", "iso2": "GR", "iso3": "GRC", "name": "Greece", "capital": "Athens", "region": "Europe", "subregion": "Southern Europe", "lat": 39.0742, "lon": 21.8243, "population": 10302720, "area_km2": 131957, "gdp_billion_usd": 250.0, "hdi": 0.893, "currency": "Euro (EUR)", "timezone": "UTC+02:00", "languages": "Greek", "calling_code": "+30"},
    {"iso_num": "620", "iso2": "PT", "iso3": "PRT", "name": "Portugal", "capital": "Lisbon", "region": "Europe", "subregion": "Southern Europe", "lat": 39.3999, "lon": -8.2245, "population": 10223349, "area_km2": 92212, "gdp_billion_usd": 298.0, "hdi": 0.874, "currency": "Euro (EUR)", "timezone": "UTC+00:00", "languages": "Portuguese", "calling_code": "+351"},
    {"iso_num": "246", "iso2": "FI", "iso3": "FIN", "name": "Finland", "capital": "Helsinki", "region": "Europe", "subregion": "Northern Europe", "lat": 61.9241, "lon": 25.7482, "population": 5549886, "area_km2": 338424, "gdp_billion_usd": 308.0, "hdi": 0.942, "currency": "Euro (EUR)", "timezone": "UTC+02:00", "languages": "Finnish, Swedish", "calling_code": "+358"},
    {"iso_num": "208", "iso2": "DK", "iso3": "DNK", "name": "Denmark", "capital": "Copenhagen", "region": "Europe", "subregion": "Northern Europe", "lat": 56.2639, "lon": 9.5018, "population": 5939695, "area_km2": 42951, "gdp_billion_usd": 409.0, "hdi": 0.952, "currency": "Danish Krone (DKK)", "timezone": "UTC+01:00", "languages": "Danish", "calling_code": "+45"},
    {"iso_num": "372", "iso2": "IE", "iso3": "IRL", "name": "Ireland", "capital": "Dublin", "region": "Europe", "subregion": "Northern Europe", "lat": 53.1424, "lon": -7.6921, "population": 5089478, "area_km2": 70273, "gdp_billion_usd": 564.0, "hdi": 0.950, "currency": "Euro (EUR)", "timezone": "UTC+00:00", "languages": "English, Irish", "calling_code": "+353"},
    {"iso_num": "152", "iso2": "CL", "iso3": "CHL", "name": "Chile", "capital": "Santiago", "region": "Americas", "subregion": "South America", "lat": -35.6751, "lon": -71.5430, "population": 19658835, "area_km2": 756102, "gdp_billion_usd": 333.0, "hdi": 0.860, "currency": "Chilean Peso (CLP)", "timezone": "UTC-04:00", "languages": "Spanish", "calling_code": "+56"},
    {"iso_num": "170", "iso2": "CO", "iso3": "COL", "name": "Colombia", "capital": "Bogota", "region": "Americas", "subregion": "South America", "lat": 4.5709, "lon": -74.2973, "population": 52321152, "area_km2": 1141748, "gdp_billion_usd": 386.0, "hdi": 0.758, "currency": "Colombian Peso (COP)", "timezone": "UTC-05:00", "languages": "Spanish", "calling_code": "+57"},
    {"iso_num": "404", "iso2": "KE", "iso3": "KEN", "name": "Kenya", "capital": "Nairobi", "region": "Africa", "subregion": "Eastern Africa", "lat": -0.0236, "lon": 37.9062, "population": 56203030, "area_km2": 580367, "gdp_billion_usd": 104.0, "hdi": 0.601, "currency": "Kenyan Shilling (KES)", "timezone": "UTC+03:00", "languages": "Swahili, English", "calling_code": "+254"},
    {"iso_num": "504", "iso2": "MA", "iso3": "MAR", "name": "Morocco", "capital": "Rabat", "region": "Africa", "subregion": "Northern Africa", "lat": 31.7917, "lon": -7.0926, "population": 38081173, "area_km2": 446550, "gdp_billion_usd": 152.0, "hdi": 0.698, "currency": "Moroccan Dirham (MAD)", "timezone": "UTC+01:00", "languages": "Arabic, Amazigh", "calling_code": "+212"},
    {"iso_num": "458", "iso2": "MY", "iso3": "MYS", "name": "Malaysia", "capital": "Kuala Lumpur", "region": "Asia", "subregion": "Southeast Asia", "lat": 4.2105, "lon": 101.9758, "population": 34671895, "area_km2": 330803, "gdp_billion_usd": 445.0, "hdi": 0.807, "currency": "Malaysian Ringgit (MYR)", "timezone": "UTC+08:00", "languages": "Malay", "calling_code": "+60"},
    {"iso_num": "608", "iso2": "PH", "iso3": "PHL", "name": "Philippines", "capital": "Manila", "region": "Asia", "subregion": "Southeast Asia", "lat": 12.8797, "lon": 121.7740, "population": 119106224, "area_km2": 300000, "gdp_billion_usd": 471.0, "hdi": 0.710, "currency": "Philippine Peso (PHP)", "timezone": "UTC+08:00", "languages": "Filipino, English", "calling_code": "+63"},
    {"iso_num": "352", "iso2": "IS", "iso3": "ISL", "name": "Iceland", "capital": "Reykjavik", "region": "Europe", "subregion": "Northern Europe", "lat": 64.9631, "lon": -19.0208, "population": 377689, "area_km2": 103000, "gdp_billion_usd": 33.0, "hdi": 0.959, "currency": "Icelandic Krona (ISK)", "timezone": "UTC+00:00", "languages": "Icelandic", "calling_code": "+354"},
]

COUNTRY_ALIASES: Dict[str, str] = {
    "usa": "united states",
    "us": "united states",
    "america": "united states",
    "u.s.": "united states",
    "u.s.a.": "united states",
    "uk": "united kingdom",
    "britain": "united kingdom",
    "great britain": "united kingdom",
    "england": "united kingdom",
    "uae": "united arab emirates",
    "korea": "south korea",
    "republic of korea": "south korea",
    "prc": "china",
    "holland": "netherlands",
    "turkiye": "turkey",
}

CITIES: List[CityRecord] = [
    {"name": "New Delhi", "country": "India", "lat": 28.6139, "lon": 77.2090, "population_metro": 33807000, "timezone": "Asia/Kolkata"},
    {"name": "Mumbai", "country": "India", "lat": 19.0760, "lon": 72.8777, "population_metro": 21673000, "timezone": "Asia/Kolkata"},
    {"name": "Bengaluru", "country": "India", "lat": 12.9716, "lon": 77.5946, "population_metro": 14008000, "timezone": "Asia/Kolkata"},
    {"name": "New York", "country": "United States", "lat": 40.7128, "lon": -74.0060, "population_metro": 19571000, "timezone": "America/New_York"},
    {"name": "San Francisco", "country": "United States", "lat": 37.7749, "lon": -122.4194, "population_metro": 4610000, "timezone": "America/Los_Angeles"},
    {"name": "Chicago", "country": "United States", "lat": 41.8781, "lon": -87.6298, "population_metro": 9440000, "timezone": "America/Chicago"},
    {"name": "London", "country": "United Kingdom", "lat": 51.5074, "lon": -0.1278, "population_metro": 14800000, "timezone": "Europe/London"},
    {"name": "Tokyo", "country": "Japan", "lat": 35.6762, "lon": 139.6503, "population_metro": 37115000, "timezone": "Asia/Tokyo"},
    {"name": "Paris", "country": "France", "lat": 48.8566, "lon": 2.3522, "population_metro": 11277000, "timezone": "Europe/Paris"},
    {"name": "Berlin", "country": "Germany", "lat": 52.5200, "lon": 13.4050, "population_metro": 4500000, "timezone": "Europe/Berlin"},
    {"name": "Beijing", "country": "China", "lat": 39.9042, "lon": 116.4074, "population_metro": 22189000, "timezone": "Asia/Shanghai"},
    {"name": "Shanghai", "country": "China", "lat": 31.2304, "lon": 121.4737, "population_metro": 29868000, "timezone": "Asia/Shanghai"},
    {"name": "Singapore", "country": "Singapore", "lat": 1.3521, "lon": 103.8198, "population_metro": 6052000, "timezone": "Asia/Singapore"},
    {"name": "Dubai", "country": "United Arab Emirates", "lat": 25.2048, "lon": 55.2708, "population_metro": 3650000, "timezone": "Asia/Dubai"},
    {"name": "Sydney", "country": "Australia", "lat": -33.8688, "lon": 151.2093, "population_metro": 5312000, "timezone": "Australia/Sydney"},
    {"name": "Toronto", "country": "Canada", "lat": 43.6532, "lon": -79.3832, "population_metro": 6431000, "timezone": "America/Toronto"},
    {"name": "Seoul", "country": "South Korea", "lat": 37.5665, "lon": 126.9780, "population_metro": 10005000, "timezone": "Asia/Seoul"},
    {"name": "Cairo", "country": "Egypt", "lat": 30.0444, "lon": 31.2357, "population_metro": 22624000, "timezone": "Africa/Cairo"},
    {"name": "Sao Paulo", "country": "Brazil", "lat": -23.5505, "lon": -46.6333, "population_metro": 22807000, "timezone": "America/Sao_Paulo"},
    {"name": "Zurich", "country": "Switzerland", "lat": 47.3769, "lon": 8.5417, "population_metro": 1440000, "timezone": "Europe/Zurich"},
    {"name": "Stockholm", "country": "Sweden", "lat": 59.3293, "lon": 18.0686, "population_metro": 1720000, "timezone": "Europe/Stockholm"},
    {"name": "Reykjavik", "country": "Iceland", "lat": 64.1466, "lon": -21.9426, "population_metro": 245000, "timezone": "Atlantic/Reykjavik"},
    {"name": "Nairobi", "country": "Kenya", "lat": -1.2921, "lon": 36.8219, "population_metro": 5541000, "timezone": "Africa/Nairobi"},
    {"name": "Istanbul", "country": "Turkey", "lat": 41.0082, "lon": 28.9784, "population_metro": 16047000, "timezone": "Europe/Istanbul"},
    {"name": "Rome", "country": "Italy", "lat": 41.9028, "lon": 12.4964, "population_metro": 4332000, "timezone": "Europe/Rome"},
    {"name": "Madrid", "country": "Spain", "lat": 40.4168, "lon": -3.7038, "population_metro": 6783000, "timezone": "Europe/Madrid"},
    {"name": "Bangkok", "country": "Thailand", "lat": 13.7563, "lon": 100.5018, "population_metro": 11234000, "timezone": "Asia/Bangkok"},
    {"name": "Mexico City", "country": "Mexico", "lat": 19.4326, "lon": -99.1332, "population_metro": 22505000, "timezone": "America/Mexico_City"},
    {"name": "Moscow", "country": "Russia", "lat": 55.7558, "lon": 37.6173, "population_metro": 12712000, "timezone": "Europe/Moscow"},
    {"name": "Athens", "country": "Greece", "lat": 37.9838, "lon": 23.7275, "population_metro": 3154000, "timezone": "Europe/Athens"},
]

COUNTRIES_BY_NAME: Dict[str, CountryRecord] = {c["name"].lower(): c for c in COUNTRIES}
COUNTRIES_BY_ISO2: Dict[str, CountryRecord] = {c["iso2"].lower(): c for c in COUNTRIES}
COUNTRIES_BY_ISO3: Dict[str, CountryRecord] = {c["iso3"].lower(): c for c in COUNTRIES}
CITIES_BY_NAME: Dict[str, CityRecord] = {c["name"].lower(): c for c in CITIES}
CITIES_BY_NAME["delhi"] = CITIES_BY_NAME["new delhi"]
CITIES_BY_NAME["bangalore"] = CITIES_BY_NAME["bengaluru"]
CITIES_BY_NAME["nyc"] = CITIES_BY_NAME["new york"]
CITIES_BY_NAME["new york city"] = CITIES_BY_NAME["new york"]
CITIES_BY_NAME["sf"] = CITIES_BY_NAME["san francisco"]
CITIES_BY_NAME["são paulo"] = CITIES_BY_NAME["sao paulo"]
