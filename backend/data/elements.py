"""Complete IUPAC-grounded 118 Chemical Elements & Common Compounds Dataset for Mind."""

from typing import Dict, List, Optional, TypedDict


class ElementRecord(TypedDict):
    z: int
    symbol: str
    name: str
    mass: float
    category: str
    period: int
    group: int
    block: str
    phase: str
    en: Optional[float]
    melt_k: Optional[float]
    boil_k: Optional[float]
    density: Optional[float]
    config: str
    shells: List[int]
    discovered: str


# Tuple format for compact, verified 118-element definition:
# (z, symbol, name, mass, category, period, group, block, phase, en, melt_k, boil_k, density, config, shells, discovered)
_RAW_ELEMENTS = [
    (1, "H", "Hydrogen", 1.008, "Reactive nonmetal", 1, 1, "s", "Gas", 2.20, 13.99, 20.27, 0.00008988, "1s¹", [1], "1766"),
    (2, "He", "Helium", 4.0026, "Noble gas", 1, 18, "s", "Gas", None, 0.95, 4.22, 0.0001785, "1s²", [2], "1868"),
    (3, "Li", "Lithium", 6.94, "Alkali metal", 2, 1, "s", "Solid", 0.98, 453.65, 1603.0, 0.534, "[He] 2s¹", [2, 1], "1817"),
    (4, "Be", "Beryllium", 9.0122, "Alkaline earth metal", 2, 2, "s", "Solid", 1.57, 1560.0, 2742.0, 1.85, "[He] 2s²", [2, 2], "1798"),
    (5, "B", "Boron", 10.81, "Metalloid", 2, 13, "p", "Solid", 2.04, 2349.0, 4200.0, 2.34, "[He] 2s² 2p¹", [2, 3], "1808"),
    (6, "C", "Carbon", 12.011, "Reactive nonmetal", 2, 14, "p", "Solid", 2.55, 3915.0, 4098.0, 2.267, "[He] 2s² 2p²", [2, 4], "Ancient"),
    (7, "N", "Nitrogen", 14.007, "Reactive nonmetal", 2, 15, "p", "Gas", 3.04, 63.15, 77.36, 0.0012506, "[He] 2s² 2p³", [2, 5], "1772"),
    (8, "O", "Oxygen", 15.999, "Reactive nonmetal", 2, 16, "p", "Gas", 3.44, 54.36, 90.20, 0.001429, "[He] 2s² 2p⁴", [2, 6], "1774"),
    (9, "F", "Fluorine", 18.998, "Reactive nonmetal", 2, 17, "p", "Gas", 3.98, 53.48, 85.03, 0.001696, "[He] 2s² 2p⁵", [2, 7], "1886"),
    (10, "Ne", "Neon", 20.180, "Noble gas", 2, 18, "p", "Gas", None, 24.56, 27.07, 0.0008999, "[He] 2s² 2p⁶", [2, 8], "1898"),
    (11, "Na", "Sodium", 22.990, "Alkali metal", 3, 1, "s", "Solid", 0.93, 370.94, 1156.1, 0.971, "[Ne] 3s¹", [2, 8, 1], "1807"),
    (12, "Mg", "Magnesium", 24.305, "Alkaline earth metal", 3, 2, "s", "Solid", 1.31, 923.0, 1363.0, 1.738, "[Ne] 3s²", [2, 8, 2], "1755"),
    (13, "Al", "Aluminum", 26.982, "Post-transition metal", 3, 13, "p", "Solid", 1.61, 933.47, 2743.0, 2.70, "[Ne] 3s² 3p¹", [2, 8, 3], "1825"),
    (14, "Si", "Silicon", 28.085, "Metalloid", 3, 14, "p", "Solid", 1.90, 1687.0, 3538.0, 2.3296, "[Ne] 3s² 3p²", [2, 8, 4], "1824"),
    (15, "P", "Phosphorus", 30.974, "Reactive nonmetal", 3, 15, "p", "Solid", 2.19, 317.3, 553.7, 1.82, "[Ne] 3s² 3p³", [2, 8, 5], "1669"),
    (16, "S", "Sulfur", 32.06, "Reactive nonmetal", 3, 16, "p", "Solid", 2.58, 388.36, 717.8, 2.067, "[Ne] 3s² 3p⁴", [2, 8, 6], "Ancient"),
    (17, "Cl", "Chlorine", 35.45, "Reactive nonmetal", 3, 17, "p", "Gas", 3.16, 171.6, 239.11, 0.003214, "[Ne] 3s² 3p⁵", [2, 8, 7], "1774"),
    (18, "Ar", "Argon", 39.948, "Noble gas", 3, 18, "p", "Gas", None, 83.81, 87.30, 0.0017837, "[Ne] 3s² 3p⁶", [2, 8, 8], "1894"),
    (19, "K", "Potassium", 39.098, "Alkali metal", 4, 1, "s", "Solid", 0.82, 336.7, 1032.0, 0.862, "[Ar] 4s¹", [2, 8, 8, 1], "1807"),
    (20, "Ca", "Calcium", 40.078, "Alkaline earth metal", 4, 2, "s", "Solid", 1.00, 1115.0, 1757.0, 1.54, "[Ar] 4s²", [2, 8, 8, 2], "1808"),
    (21, "Sc", "Scandium", 44.956, "Transition metal", 4, 3, "d", "Solid", 1.36, 1814.0, 3109.0, 2.985, "[Ar] 3d¹ 4s²", [2, 8, 9, 2], "1879"),
    (22, "Ti", "Titanium", 47.867, "Transition metal", 4, 4, "d", "Solid", 1.54, 1941.0, 3560.0, 4.506, "[Ar] 3d² 4s²", [2, 8, 10, 2], "1791"),
    (23, "V", "Vanadium", 50.942, "Transition metal", 4, 5, "d", "Solid", 1.63, 2183.0, 3680.0, 6.11, "[Ar] 3d³ 4s²", [2, 8, 11, 2], "1801"),
    (24, "Cr", "Chromium", 51.996, "Transition metal", 4, 6, "d", "Solid", 1.66, 2180.0, 2944.0, 7.15, "[Ar] 3d⁵ 4s¹", [2, 8, 13, 1], "1797"),
    (25, "Mn", "Manganese", 54.938, "Transition metal", 4, 7, "d", "Solid", 1.55, 1519.0, 2334.0, 7.44, "[Ar] 3d⁵ 4s²", [2, 8, 13, 2], "1774"),
    (26, "Fe", "Iron", 55.845, "Transition metal", 4, 8, "d", "Solid", 1.83, 1811.0, 3134.0, 7.874, "[Ar] 3d⁶ 4s²", [2, 8, 14, 2], "Ancient"),
    (27, "Co", "Cobalt", 58.933, "Transition metal", 4, 9, "d", "Solid", 1.88, 1768.0, 3200.0, 8.86, "[Ar] 3d⁷ 4s²", [2, 8, 15, 2], "1735"),
    (28, "Ni", "Nickel", 58.693, "Transition metal", 4, 10, "d", "Solid", 1.91, 1728.0, 3003.0, 8.912, "[Ar] 3d⁸ 4s²", [2, 8, 16, 2], "1751"),
    (29, "Cu", "Copper", 63.546, "Transition metal", 4, 11, "d", "Solid", 1.90, 1357.77, 2835.0, 8.96, "[Ar] 3d¹⁰ 4s¹", [2, 8, 18, 1], "Ancient"),
    (30, "Zn", "Zinc", 65.38, "Transition metal", 4, 12, "d", "Solid", 1.65, 692.68, 1180.0, 7.134, "[Ar] 3d¹⁰ 4s²", [2, 8, 18, 2], "1746"),
    (31, "Ga", "Gallium", 69.723, "Post-transition metal", 4, 13, "p", "Solid", 1.81, 302.91, 2673.0, 5.907, "[Ar] 3d¹⁰ 4s² 4p¹", [2, 8, 18, 3], "1875"),
    (32, "Ge", "Germanium", 72.630, "Metalloid", 4, 14, "p", "Solid", 2.01, 1211.4, 3106.0, 5.323, "[Ar] 3d¹⁰ 4s² 4p²", [2, 8, 18, 4], "1886"),
    (33, "As", "Arsenic", 74.922, "Metalloid", 4, 15, "p", "Solid", 2.18, 1090.0, 887.0, 5.776, "[Ar] 3d¹⁰ 4s² 4p³", [2, 8, 18, 5], "Ancient"),
    (34, "Se", "Selenium", 78.971, "Reactive nonmetal", 4, 16, "p", "Solid", 2.55, 494.0, 958.0, 4.809, "[Ar] 3d¹⁰ 4s² 4p⁴", [2, 8, 18, 6], "1817"),
    (35, "Br", "Bromine", 79.904, "Reactive nonmetal", 4, 17, "p", "Liquid", 2.96, 265.8, 332.0, 3.122, "[Ar] 3d¹⁰ 4s² 4p⁵", [2, 8, 18, 7], "1826"),
    (36, "Kr", "Krypton", 83.798, "Noble gas", 4, 18, "p", "Gas", 3.00, 115.78, 119.93, 0.003733, "[Ar] 3d¹⁰ 4s² 4p⁶", [2, 8, 18, 8], "1898"),
    (37, "Rb", "Rubidium", 85.468, "Alkali metal", 5, 1, "s", "Solid", 0.82, 312.45, 961.0, 1.532, "[Kr] 5s¹", [2, 8, 18, 8, 1], "1861"),
    (38, "Sr", "Strontium", 87.62, "Alkaline earth metal", 5, 2, "s", "Solid", 0.95, 1050.0, 1650.0, 2.64, "[Kr] 5s²", [2, 8, 18, 8, 2], "1790"),
    (39, "Y", "Yttrium", 88.906, "Transition metal", 5, 3, "d", "Solid", 1.22, 1799.0, 3203.0, 4.469, "[Kr] 4d¹ 5s²", [2, 8, 18, 9, 2], "1794"),
    (40, "Zr", "Zirconium", 91.224, "Transition metal", 5, 4, "d", "Solid", 1.33, 2128.0, 4650.0, 6.506, "[Kr] 4d² 5s²", [2, 8, 18, 10, 2], "1789"),
    (41, "Nb", "Niobium", 92.906, "Transition metal", 5, 5, "d", "Solid", 1.60, 2750.0, 5017.0, 8.57, "[Kr] 4d⁴ 5s¹", [2, 8, 18, 12, 1], "1801"),
    (42, "Mo", "Molybdenum", 95.95, "Transition metal", 5, 6, "d", "Solid", 2.16, 2896.0, 4912.0, 10.22, "[Kr] 4d⁵ 5s¹", [2, 8, 18, 13, 1], "1778"),
    (43, "Tc", "Technetium", 98.0, "Transition metal", 5, 7, "d", "Solid", 1.90, 2430.0, 4538.0, 11.5, "[Kr] 4d⁵ 5s²", [2, 8, 18, 13, 2], "1937"),
    (44, "Ru", "Ruthenium", 101.07, "Transition metal", 5, 8, "d", "Solid", 2.20, 2607.0, 4423.0, 12.37, "[Kr] 4d⁷ 5s¹", [2, 8, 18, 15, 1], "1844"),
    (45, "Rh", "Rhodium", 102.91, "Transition metal", 5, 9, "d", "Solid", 2.28, 2237.0, 3968.0, 12.41, "[Kr] 4d⁸ 5s¹", [2, 8, 18, 16, 1], "1803"),
    (46, "Pd", "Palladium", 106.42, "Transition metal", 5, 10, "d", "Solid", 2.20, 1828.05, 3236.0, 12.02, "[Kr] 4d¹⁰", [2, 8, 18, 18], "1803"),
    (47, "Ag", "Silver", 107.87, "Transition metal", 5, 11, "d", "Solid", 1.93, 1234.93, 2435.0, 10.501, "[Kr] 4d¹⁰ 5s¹", [2, 8, 18, 18, 1], "Ancient"),
    (48, "Cd", "Cadmium", 112.41, "Transition metal", 5, 12, "d", "Solid", 1.69, 594.22, 1040.0, 8.69, "[Kr] 4d¹⁰ 5s²", [2, 8, 18, 18, 2], "1817"),
    (49, "In", "Indium", 114.82, "Post-transition metal", 5, 13, "p", "Solid", 1.78, 429.75, 2345.0, 7.31, "[Kr] 4d¹⁰ 5s² 5p¹", [2, 8, 18, 18, 3], "1863"),
    (50, "Sn", "Tin", 118.71, "Post-transition metal", 5, 14, "p", "Solid", 1.96, 505.08, 2875.0, 7.287, "[Kr] 4d¹⁰ 5s² 5p²", [2, 8, 18, 18, 4], "Ancient"),
    (51, "Sb", "Antimony", 121.76, "Metalloid", 5, 15, "p", "Solid", 2.05, 903.78, 1908.0, 6.685, "[Kr] 4d¹⁰ 5s² 5p³", [2, 8, 18, 18, 5], "Ancient"),
    (52, "Te", "Tellurium", 127.60, "Metalloid", 5, 16, "p", "Solid", 2.10, 722.66, 1261.0, 6.232, "[Kr] 4d¹⁰ 5s² 5p⁴", [2, 8, 18, 18, 6], "1782"),
    (53, "I", "Iodine", 126.90, "Reactive nonmetal", 5, 17, "p", "Solid", 2.66, 386.85, 457.4, 4.93, "[Kr] 4d¹⁰ 5s² 5p⁵", [2, 8, 18, 18, 7], "1811"),
    (54, "Xe", "Xenon", 131.29, "Noble gas", 5, 18, "p", "Gas", 2.60, 161.4, 165.05, 0.005887, "[Kr] 4d¹⁰ 5s² 5p⁶", [2, 8, 18, 18, 8], "1898"),
    (55, "Cs", "Cesium", 132.91, "Alkali metal", 6, 1, "s", "Solid", 0.79, 301.7, 944.0, 1.873, "[Xe] 6s¹", [2, 8, 18, 18, 8, 1], "1860"),
    (56, "Ba", "Barium", 137.33, "Alkaline earth metal", 6, 2, "s", "Solid", 0.89, 1000.0, 2118.0, 3.594, "[Xe] 6s²", [2, 8, 18, 18, 8, 2], "1808"),
    (57, "La", "Lanthanum", 138.91, "Lanthanide", 6, 3, "f", "Solid", 1.10, 1193.0, 3737.0, 6.145, "[Xe] 5d¹ 6s²", [2, 8, 18, 18, 9, 2], "1839"),
    (58, "Ce", "Cerium", 140.12, "Lanthanide", 6, 3, "f", "Solid", 1.12, 1068.0, 3716.0, 6.77, "[Xe] 4f¹ 5d¹ 6s²", [2, 8, 18, 19, 9, 2], "1803"),
    (59, "Pr", "Praseodymium", 140.91, "Lanthanide", 6, 3, "f", "Solid", 1.13, 1208.0, 3403.0, 6.773, "[Xe] 4f³ 6s²", [2, 8, 18, 21, 8, 2], "1885"),
    (60, "Nd", "Neodymium", 144.24, "Lanthanide", 6, 3, "f", "Solid", 1.14, 1297.0, 3347.0, 7.007, "[Xe] 4f⁴ 6s²", [2, 8, 18, 22, 8, 2], "1885"),
    (61, "Pm", "Promethium", 145.0, "Lanthanide", 6, 3, "f", "Solid", 1.13, 1315.0, 3273.0, 7.26, "[Xe] 4f⁵ 6s²", [2, 8, 18, 23, 8, 2], "1945"),
    (62, "Sm", "Samarium", 150.36, "Lanthanide", 6, 3, "f", "Solid", 1.17, 1345.0, 2173.0, 7.52, "[Xe] 4f⁶ 6s²", [2, 8, 18, 24, 8, 2], "1879"),
    (63, "Eu", "Europium", 151.96, "Lanthanide", 6, 3, "f", "Solid", 1.20, 1099.0, 1802.0, 5.243, "[Xe] 4f⁷ 6s²", [2, 8, 18, 25, 8, 2], "1901"),
    (64, "Gd", "Gadolinium", 157.25, "Lanthanide", 6, 3, "f", "Solid", 1.20, 1585.0, 3273.0, 7.895, "[Xe] 4f⁷ 5d¹ 6s²", [2, 8, 18, 25, 9, 2], "1880"),
    (65, "Tb", "Terbium", 158.93, "Lanthanide", 6, 3, "f", "Solid", 1.10, 1629.0, 3396.0, 8.229, "[Xe] 4f⁹ 6s²", [2, 8, 18, 27, 8, 2], "1843"),
    (66, "Dy", "Dysprosium", 162.50, "Lanthanide", 6, 3, "f", "Solid", 1.22, 1680.0, 2840.0, 8.55, "[Xe] 4f¹⁰ 6s²", [2, 8, 18, 28, 8, 2], "1886"),
    (67, "Ho", "Holmium", 164.93, "Lanthanide", 6, 3, "f", "Solid", 1.23, 1734.0, 2873.0, 8.795, "[Xe] 4f¹¹ 6s²", [2, 8, 18, 29, 8, 2], "1878"),
    (68, "Er", "Erbium", 167.26, "Lanthanide", 6, 3, "f", "Solid", 1.24, 1802.0, 3141.0, 9.066, "[Xe] 4f¹² 6s²", [2, 8, 18, 30, 8, 2], "1843"),
    (69, "Tm", "Thulium", 168.93, "Lanthanide", 6, 3, "f", "Solid", 1.25, 1818.0, 2223.0, 9.321, "[Xe] 4f¹³ 6s²", [2, 8, 18, 31, 8, 2], "1879"),
    (70, "Yb", "Ytterbium", 173.05, "Lanthanide", 6, 3, "f", "Solid", 1.10, 1097.0, 1469.0, 6.965, "[Xe] 4f¹⁴ 6s²", [2, 8, 18, 32, 8, 2], "1878"),
    (71, "Lu", "Lutetium", 174.97, "Lanthanide", 6, 3, "d", "Solid", 1.27, 1925.0, 3675.0, 9.84, "[Xe] 4f¹⁴ 5d¹ 6s²", [2, 8, 18, 32, 9, 2], "1907"),
    (72, "Hf", "Hafnium", 178.49, "Transition metal", 6, 4, "d", "Solid", 1.30, 2506.0, 4876.0, 13.31, "[Xe] 4f¹⁴ 5d² 6s²", [2, 8, 18, 32, 10, 2], "1923"),
    (73, "Ta", "Tantalum", 180.95, "Transition metal", 6, 5, "d", "Solid", 1.50, 3290.0, 5731.0, 16.654, "[Xe] 4f¹⁴ 5d³ 6s²", [2, 8, 18, 32, 11, 2], "1802"),
    (74, "W", "Tungsten", 183.84, "Transition metal", 6, 6, "d", "Solid", 2.36, 3695.0, 6203.0, 19.25, "[Xe] 4f¹⁴ 5d⁴ 6s²", [2, 8, 18, 32, 12, 2], "1783"),
    (75, "Re", "Rhenium", 186.21, "Transition metal", 6, 7, "d", "Solid", 1.90, 3459.0, 5869.0, 21.02, "[Xe] 4f¹⁴ 5d⁵ 6s²", [2, 8, 18, 32, 13, 2], "1925"),
    (76, "Os", "Osmium", 190.23, "Transition metal", 6, 8, "d", "Solid", 2.20, 3306.0, 5285.0, 22.59, "[Xe] 4f¹⁴ 5d⁶ 6s²", [2, 8, 18, 32, 14, 2], "1803"),
    (77, "Ir", "Iridium", 192.22, "Transition metal", 6, 9, "d", "Solid", 2.20, 2719.0, 4403.0, 22.56, "[Xe] 4f¹⁴ 5d⁷ 6s²", [2, 8, 18, 32, 15, 2], "1803"),
    (78, "Pt", "Platinum", 195.08, "Transition metal", 6, 10, "d", "Solid", 2.28, 2041.4, 4098.0, 21.46, "[Xe] 4f¹⁴ 5d⁹ 6s¹", [2, 8, 18, 32, 17, 1], "1735"),
    (79, "Au", "Gold", 196.97, "Transition metal", 6, 11, "d", "Solid", 2.54, 1337.33, 3243.0, 19.282, "[Xe] 4f¹⁴ 5d¹⁰ 6s¹", [2, 8, 18, 32, 18, 1], "Ancient"),
    (80, "Hg", "Mercury", 200.59, "Transition metal", 6, 12, "d", "Liquid", 2.00, 234.32, 629.88, 13.5336, "[Xe] 4f¹⁴ 5d¹⁰ 6s²", [2, 8, 18, 32, 18, 2], "Ancient"),
    (81, "Tl", "Thallium", 204.38, "Post-transition metal", 6, 13, "p", "Solid", 1.62, 577.0, 1746.0, 11.85, "[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p¹", [2, 8, 18, 32, 18, 3], "1861"),
    (82, "Pb", "Lead", 207.2, "Post-transition metal", 6, 14, "p", "Solid", 1.87, 600.61, 2022.0, 11.342, "[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p²", [2, 8, 18, 32, 18, 4], "Ancient"),
    (83, "Bi", "Bismuth", 208.98, "Post-transition metal", 6, 15, "p", "Solid", 2.02, 544.7, 1837.0, 9.807, "[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p³", [2, 8, 18, 32, 18, 5], "1753"),
    (84, "Po", "Polonium", 209.0, "Post-transition metal", 6, 16, "p", "Solid", 2.00, 527.0, 1235.0, 9.32, "[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p⁴", [2, 8, 18, 32, 18, 6], "1898"),
    (85, "At", "Astatine", 210.0, "Metalloid", 6, 17, "p", "Solid", 2.20, 575.0, 610.0, 7.0, "[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p⁵", [2, 8, 18, 32, 18, 7], "1940"),
    (86, "Rn", "Radon", 222.0, "Noble gas", 6, 18, "p", "Gas", 2.20, 202.0, 211.5, 0.00973, "[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p⁶", [2, 8, 18, 32, 18, 8], "1900"),
    (87, "Fr", "Francium", 223.0, "Alkali metal", 7, 1, "s", "Solid", 0.70, 300.0, 950.0, 1.87, "[Rn] 7s¹", [2, 8, 18, 32, 18, 8, 1], "1939"),
    (88, "Ra", "Radium", 226.0, "Alkaline earth metal", 7, 2, "s", "Solid", 0.90, 973.0, 2010.0, 5.5, "[Rn] 7s²", [2, 8, 18, 32, 18, 8, 2], "1898"),
    (89, "Ac", "Actinium", 227.0, "Actinide", 7, 3, "f", "Solid", 1.10, 1500.0, 3500.0, 10.07, "[Rn] 6d¹ 7s²", [2, 8, 18, 32, 18, 9, 2], "1899"),
    (90, "Th", "Thorium", 232.04, "Actinide", 7, 3, "f", "Solid", 1.30, 2023.0, 5061.0, 11.72, "[Rn] 6d² 7s²", [2, 8, 18, 32, 18, 10, 2], "1829"),
    (91, "Pa", "Protactinium", 231.04, "Actinide", 7, 3, "f", "Solid", 1.50, 1841.0, 4300.0, 15.37, "[Rn] 5f² 6d¹ 7s²", [2, 8, 18, 32, 20, 9, 2], "1913"),
    (92, "U", "Uranium", 238.03, "Actinide", 7, 3, "f", "Solid", 1.38, 1405.3, 4404.0, 18.95, "[Rn] 5f³ 6d¹ 7s²", [2, 8, 18, 32, 21, 9, 2], "1789"),
    (93, "Np", "Neptunium", 237.0, "Actinide", 7, 3, "f", "Solid", 1.36, 912.0, 4447.0, 20.45, "[Rn] 5f⁴ 6d¹ 7s²", [2, 8, 18, 32, 22, 9, 2], "1940"),
    (94, "Pu", "Plutonium", 244.0, "Actinide", 7, 3, "f", "Solid", 1.28, 912.5, 3505.0, 19.84, "[Rn] 5f⁶ 7s²", [2, 8, 18, 32, 24, 8, 2], "1940"),
    (95, "Am", "Americium", 243.0, "Actinide", 7, 3, "f", "Solid", 1.13, 1449.0, 2880.0, 13.69, "[Rn] 5f⁷ 7s²", [2, 8, 18, 32, 25, 8, 2], "1944"),
    (96, "Cm", "Curium", 247.0, "Actinide", 7, 3, "f", "Solid", 1.28, 1613.0, 3383.0, 13.51, "[Rn] 5f⁷ 6d¹ 7s²", [2, 8, 18, 32, 25, 9, 2], "1944"),
    (97, "Bk", "Berkelium", 247.0, "Actinide", 7, 3, "f", "Solid", 1.30, 1259.0, 2900.0, 14.79, "[Rn] 5f⁹ 7s²", [2, 8, 18, 32, 27, 8, 2], "1949"),
    (98, "Cf", "Californium", 251.0, "Actinide", 7, 3, "f", "Solid", 1.30, 1173.0, 1743.0, 15.1, "[Rn] 5f¹⁰ 7s²", [2, 8, 18, 32, 28, 8, 2], "1950"),
    (99, "Es", "Einsteinium", 252.0, "Actinide", 7, 3, "f", "Solid", 1.30, 1133.0, 1269.0, 8.84, "[Rn] 5f¹¹ 7s²", [2, 8, 18, 32, 29, 8, 2], "1952"),
    (100, "Fm", "Fermium", 257.0, "Actinide", 7, 3, "f", "Solid", 1.30, 1800.0, None, None, "[Rn] 5f¹² 7s²", [2, 8, 18, 32, 30, 8, 2], "1952"),
    (101, "Md", "Mendelevium", 258.0, "Actinide", 7, 3, "f", "Solid", 1.30, 1100.0, None, None, "[Rn] 5f¹³ 7s²", [2, 8, 18, 32, 31, 8, 2], "1955"),
    (102, "No", "Nobelium", 259.0, "Actinide", 7, 3, "f", "Solid", 1.30, 1100.0, None, None, "[Rn] 5f¹⁴ 7s²", [2, 8, 18, 32, 32, 8, 2], "1958"),
    (103, "Lr", "Lawrencium", 266.0, "Actinide", 7, 3, "d", "Solid", 1.30, 1900.0, None, None, "[Rn] 5f¹⁴ 7s² 7p¹", [2, 8, 18, 32, 32, 8, 3], "1961"),
    (104, "Rf", "Rutherfordium", 267.0, "Transition metal", 7, 4, "d", "Solid", None, 2400.0, 5800.0, 23.2, "[Rn] 5f¹⁴ 6d² 7s²", [2, 8, 18, 32, 32, 10, 2], "1969"),
    (105, "Db", "Dubnium", 268.0, "Transition metal", 7, 5, "d", "Solid", None, None, None, 29.3, "[Rn] 5f¹⁴ 6d³ 7s²", [2, 8, 18, 32, 32, 11, 2], "1970"),
    (106, "Sg", "Seaborgium", 269.0, "Transition metal", 7, 6, "d", "Solid", None, None, None, 35.0, "[Rn] 5f¹⁴ 6d⁴ 7s²", [2, 8, 18, 32, 32, 12, 2], "1974"),
    (107, "Bh", "Bohrium", 270.0, "Transition metal", 7, 7, "d", "Solid", None, None, None, 37.1, "[Rn] 5f¹⁴ 6d⁵ 7s²", [2, 8, 18, 32, 32, 13, 2], "1981"),
    (108, "Hs", "Hassium", 277.0, "Transition metal", 7, 8, "d", "Solid", None, None, None, 40.7, "[Rn] 5f¹⁴ 6d⁶ 7s²", [2, 8, 18, 32, 32, 14, 2], "1984"),
    (109, "Mt", "Meitnerium", 278.0, "Transition metal", 7, 9, "d", "Solid", None, None, None, 37.4, "[Rn] 5f¹⁴ 6d⁷ 7s²", [2, 8, 18, 32, 32, 15, 2], "1982"),
    (110, "Ds", "Darmstadtium", 281.0, "Transition metal", 7, 10, "d", "Solid", None, None, None, 34.8, "[Rn] 5f¹⁴ 6d⁸ 7s²", [2, 8, 18, 32, 32, 16, 2], "1994"),
    (111, "Rg", "Roentgenium", 282.0, "Transition metal", 7, 11, "d", "Solid", None, None, None, 28.7, "[Rn] 5f¹⁴ 6d⁹ 7s²", [2, 8, 18, 32, 32, 17, 2], "1994"),
    (112, "Cn", "Copernicium", 285.0, "Transition metal", 7, 12, "d", "Liquid", None, None, 357.0, 23.7, "[Rn] 5f¹⁴ 6d¹⁰ 7s²", [2, 8, 18, 32, 32, 18, 2], "1996"),
    (113, "Nh", "Nihonium", 286.0, "Post-transition metal", 7, 13, "p", "Solid", None, 700.0, 1430.0, 16.0, "[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p¹", [2, 8, 18, 32, 32, 18, 3], "2004"),
    (114, "Fl", "Flerovium", 289.0, "Post-transition metal", 7, 14, "p", "Solid", None, 200.0, 380.0, 14.0, "[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p²", [2, 8, 18, 32, 32, 18, 4], "1999"),
    (115, "Mc", "Moscovium", 290.0, "Post-transition metal", 7, 15, "p", "Solid", None, 700.0, 1400.0, 13.5, "[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p³", [2, 8, 18, 32, 32, 18, 5], "2003"),
    (116, "Lv", "Livermorium", 293.0, "Post-transition metal", 7, 16, "p", "Solid", None, 709.0, 1085.0, 12.9, "[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁴", [2, 8, 18, 32, 32, 18, 6], "2000"),
    (117, "Ts", "Tennessine", 294.0, "Metalloid", 7, 17, "p", "Solid", None, 723.0, 883.0, 7.2, "[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁵", [2, 8, 18, 32, 32, 18, 7], "2010"),
    (118, "Og", "Oganesson", 294.0, "Noble gas", 7, 18, "p", "Solid", None, 325.0, 450.0, 5.0, "[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁶", [2, 8, 18, 32, 32, 18, 8], "2002"),
]

ELEMENTS: List[ElementRecord] = [
    {
        "z": row[0],
        "symbol": row[1],
        "name": row[2],
        "mass": row[3],
        "category": row[4],
        "period": row[5],
        "group": row[6],
        "block": row[7],
        "phase": row[8],
        "en": row[9],
        "melt_k": row[10],
        "boil_k": row[11],
        "density": row[12],
        "config": row[13],
        "shells": row[14],
        "discovered": row[15],
    }
    for row in _RAW_ELEMENTS
]

BY_SYMBOL: Dict[str, ElementRecord] = {e["symbol"].lower(): e for e in ELEMENTS}
BY_NAME: Dict[str, ElementRecord] = {e["name"].lower(): e for e in ELEMENTS}
BY_Z: Dict[int, ElementRecord] = {e["z"]: e for e in ELEMENTS}
BY_SYMBOL_EXACT: Dict[str, ElementRecord] = {e["symbol"]: e for e in ELEMENTS}

COMMON_COMPOUNDS: Dict[str, Dict[str, str]] = {
    "water": {"formula": "H2O", "iupac": "Oxidane", "notes": "Polar protic solvent; triple point 273.16 K, 611.657 Pa"},
    "carbon dioxide": {"formula": "CO2", "iupac": "Carbon dioxide", "notes": "Linear molecule (D_∞h); primary greenhouse gas"},
    "glucose": {"formula": "C6H12O6", "iupac": "(2R,3S,4R,5R)-2,3,4,5,6-Pentahydroxyhexanal", "notes": "Primary cellular energy monosaccharide"},
    "sulfuric acid": {"formula": "H2SO4", "iupac": "Sulfuric acid", "notes": "Strong diprotic mineral acid; industrial benchmark"},
    "hydrochloric acid": {"formula": "HCl", "iupac": "Hydrogen chloride", "notes": "Strong monoprotic acid; gastric acid component"},
    "ammonia": {"formula": "NH3", "iupac": "Azane", "notes": "Trigonal pyramidal; Haber-Bosch fertilizer feedstock"},
    "methane": {"formula": "CH4", "iupac": "Methane", "notes": "Tetrahedral sp³ hydrocarbon; bond angle 109.5°"},
    "ethanol": {"formula": "C2H5OH", "iupac": "Ethanol", "notes": "Primary alcohol; miscible in water"},
    "caffeine": {"formula": "C8H10N4O2", "iupac": "1,3,7-Trimethylpurine-2,6-dione", "notes": "Methylxanthine central nervous system stimulant"},
    "aspirin": {"formula": "C9H8O4", "iupac": "2-Acetoxybenzoic acid", "notes": "Cyclooxygenase inhibitor / analgesic"},
    "salt": {"formula": "NaCl", "iupac": "Sodium chloride", "notes": "Face-centered cubic ionic crystal lattice"},
    "sodium chloride": {"formula": "NaCl", "iupac": "Sodium chloride", "notes": "Face-centered cubic ionic crystal lattice"},
    "baking soda": {"formula": "NaHCO3", "iupac": "Sodium hydrogen carbonate", "notes": "Amphoteric bicarbonate buffer"},
    "sucrose": {"formula": "C12H22O11", "iupac": "Sucrose", "notes": "Disaccharide of glucose and fructose"},
    "benzene": {"formula": "C6H6", "iupac": "Benzene", "notes": "Aromatic 6 π-electron conjugated ring"},
    "acetone": {"formula": "C3H6O", "iupac": "Propan-2-one", "notes": "Simplest ketone; polar aprotic solvent"},
    "nitric acid": {"formula": "HNO3", "iupac": "Nitric acid", "notes": "Strong oxidizing mineral acid"},
    "phosphoric acid": {"formula": "H3PO4", "iupac": "Phosphoric acid", "notes": "Triprotic acid; DNA/ATP backbone moiety"},
    "calcium carbonate": {"formula": "CaCO3", "iupac": "Calcium carbonate", "notes": "Calcite/aragonite mineral; limestone and shells"},
    "ozone": {"formula": "O3", "iupac": "Trioxygen", "notes": "Bent resonant allotrope; stratospheric UV absorber"},
}
