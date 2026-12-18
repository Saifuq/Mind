"""Curated Academic & Everyday Knowledge Databases for Mind (Constants, Planets, Nutrition, People, History)."""

from typing import Dict, List, TypedDict


class ConstantRecord(TypedDict):
    symbol: str
    latex: str
    name: str
    value: float
    uncertainty: str
    unit: str
    category: str
    description: str


PHYSICAL_CONSTANTS: Dict[str, ConstantRecord] = {
    "speed of light": {"symbol": "c", "latex": "c", "name": "Speed of light in vacuum", "value": 299792458.0, "uncertainty": "exact", "unit": "m/s", "category": "Relativity & Electromagnetism", "description": "Defining exact SI speed of massless electromagnetic waves in vacuum."},
    "planck constant": {"symbol": "h", "latex": "h", "name": "Planck constant", "value": 6.62607015e-34, "uncertainty": "exact", "unit": "J·s", "category": "Quantum Mechanics", "description": "Fundamental quantum of electromagnetic action; defines the kilogram."},
    "reduced planck constant": {"symbol": "ħ", "latex": "\\hbar", "name": "Reduced Planck constant (Dirac)", "value": 1.0545718176461565e-34, "uncertainty": "exact", "unit": "J·s", "category": "Quantum Mechanics", "description": "h / (2π); quantum of angular momentum."},
    "gravitational constant": {"symbol": "G", "latex": "G", "name": "Newtonian constant of gravitation", "value": 6.67430e-11, "uncertainty": "± 0.00015e-11", "unit": "m³/(kg·s²)", "category": "Gravitation & Astrophysics", "description": "Coupling constant in Newton's law of universal gravitation and Einstein field equations."},
    "boltzmann constant": {"symbol": "k_B", "latex": "k_B", "name": "Boltzmann constant", "value": 1.380649e-23, "uncertainty": "exact", "unit": "J/K", "category": "Thermodynamics", "description": "Relates average kinetic energy of particles to temperature; defines the kelvin."},
    "avogadro constant": {"symbol": "N_A", "latex": "N_A", "name": "Avogadro constant", "value": 6.02214076e23, "uncertainty": "exact", "unit": "mol⁻¹", "category": "Chemistry & Statistical Mechanics", "description": "Number of constituent particles in one mole; defines the mole."},
    "elementary charge": {"symbol": "e", "latex": "e", "name": "Elementary charge", "value": 1.602176634e-19, "uncertainty": "exact", "unit": "C", "category": "Electromagnetism", "description": "Magnitude of electric charge carried by a single proton or electron."},
    "vacuum permittivity": {"symbol": "ε₀", "latex": "\\varepsilon_0", "name": "Vacuum electric permittivity", "value": 8.8541878188e-12, "uncertainty": "± 0.0000000014e-12", "unit": "F/m", "category": "Electromagnetism", "description": "Electric constant relating electric field and displacement in free space."},
    "vacuum permeability": {"symbol": "μ₀", "latex": "\\mu_0", "name": "Vacuum magnetic permeability", "value": 1.25663706127e-6, "uncertainty": "± 0.00000000020e-6", "unit": "N/A²", "category": "Electromagnetism", "description": "Magnetic constant governing magnetic flux density in vacuum."},
    "electron mass": {"symbol": "m_e", "latex": "m_e", "name": "Electron rest mass", "value": 9.1093837139e-31, "uncertainty": "± 0.0000000028e-31", "unit": "kg", "category": "Particle Physics", "description": "Rest mass of a stationary electron (~0.51099895 MeV/c²)."},
    "proton mass": {"symbol": "m_p", "latex": "m_p", "name": "Proton rest mass", "value": 1.67262192595e-27, "uncertainty": "± 0.00000000052e-27", "unit": "kg", "category": "Particle Physics", "description": "Rest mass of a proton (~938.272 MeV/c²)."},
    "gas constant": {"symbol": "R", "latex": "R", "name": "Molar gas constant", "value": 8.31446261815324, "uncertainty": "exact", "unit": "J/(mol·K)", "category": "Thermodynamics", "description": "Product N_A · k_B used in the ideal gas law PV = nRT."},
    "stefan boltzmann constant": {"symbol": "σ", "latex": "\\sigma_{\\text{SB}}", "name": "Stefan-Boltzmann constant", "value": 5.670374419e-8, "uncertainty": "exact", "unit": "W/(m²·K⁴)", "category": "Thermodynamics & Radiation", "description": "Proportionality constant for black-body radiant emittance j* = σT⁴."},
    "standard gravity": {"symbol": "g₀", "latex": "g_0", "name": "Standard acceleration of gravity", "value": 9.80665, "uncertainty": "exact", "unit": "m/s²", "category": "Mechanics", "description": "Conventional standard value of gravitational acceleration at Earth's surface."},
    "fine structure constant": {"symbol": "α", "latex": "\\alpha", "name": "Fine-structure constant", "value": 0.0072973525643, "uncertainty": "± 0.0000000011e-3", "unit": "dimensionless", "category": "Quantum Electrodynamics", "description": "α ≈ 1/137.035999; dimensionless strength of electromagnetic interaction."},
}

CONSTANT_ALIASES: Dict[str, str] = {
    "c": "speed of light",
    "speed of light": "speed of light",
    "h": "planck constant",
    "planck": "planck constant",
    "hbar": "reduced planck constant",
    "dirac constant": "reduced planck constant",
    "gravitational constant": "gravitational constant",
    "newton gravitational constant": "gravitational constant",
    "boltzmann": "boltzmann constant",
    "k_b": "boltzmann constant",
    "kb": "boltzmann constant",
    "avogadro": "avogadro constant",
    "na": "avogadro constant",
    "n_a": "avogadro constant",
    "elementary charge": "elementary charge",
    "electron charge": "elementary charge",
    "epsilon_0": "vacuum permittivity",
    "eps0": "vacuum permittivity",
    "mu_0": "vacuum permeability",
    "mu0": "vacuum permeability",
    "electron mass": "electron mass",
    "m_e": "electron mass",
    "proton mass": "proton mass",
    "m_p": "proton mass",
    "gas constant": "gas constant",
    "ideal gas constant": "gas constant",
    "stefan boltzmann": "stefan boltzmann constant",
    "standard gravity": "standard gravity",
    "fine structure constant": "fine structure constant",
    "fine-structure constant": "fine structure constant",
}

PLANETS: Dict[str, Dict] = {
    "mercury": {"name": "Mercury", "type": "Terrestrial Planet", "mass_kg": 3.3011e23, "radius_km": 2439.7, "au": 0.387, "orbital_days": 87.97, "gravity_ms2": 3.70, "escape_kms": 4.25, "temp_c": 167, "moons": 0, "eccentricity": 0.2056, "axial_tilt_deg": 0.03, "color": "#9ca3af"},
    "venus": {"name": "Venus", "type": "Terrestrial Planet", "mass_kg": 4.8675e24, "radius_km": 6051.8, "au": 0.723, "orbital_days": 224.70, "gravity_ms2": 8.87, "escape_kms": 10.36, "temp_c": 464, "moons": 0, "eccentricity": 0.0067, "axial_tilt_deg": 177.36, "color": "#f59e0b"},
    "earth": {"name": "Earth", "type": "Terrestrial Planet", "mass_kg": 5.9722e24, "radius_km": 6371.0, "au": 1.000, "orbital_days": 365.256, "gravity_ms2": 9.807, "escape_kms": 11.186, "temp_c": 15, "moons": 1, "eccentricity": 0.0167, "axial_tilt_deg": 23.44, "color": "#3b82f6"},
    "mars": {"name": "Mars", "type": "Terrestrial Planet", "mass_kg": 6.4171e23, "radius_km": 3389.5, "au": 1.524, "orbital_days": 686.98, "gravity_ms2": 3.721, "escape_kms": 5.027, "temp_c": -65, "moons": 2, "eccentricity": 0.0934, "axial_tilt_deg": 25.19, "color": "#ef4444"},
    "jupiter": {"name": "Jupiter", "type": "Gas Giant", "mass_kg": 1.8982e27, "radius_km": 69911.0, "au": 5.204, "orbital_days": 4332.59, "gravity_ms2": 24.79, "escape_kms": 59.5, "temp_c": -110, "moons": 95, "eccentricity": 0.0489, "axial_tilt_deg": 3.13, "color": "#d97706"},
    "saturn": {"name": "Saturn", "type": "Gas Giant", "mass_kg": 5.6834e26, "radius_km": 58232.0, "au": 9.582, "orbital_days": 10759.22, "gravity_ms2": 10.44, "escape_kms": 35.5, "temp_c": -140, "moons": 146, "eccentricity": 0.0565, "axial_tilt_deg": 26.73, "color": "#eab308"},
    "uranus": {"name": "Uranus", "type": "Ice Giant", "mass_kg": 8.6810e25, "radius_km": 25362.0, "au": 19.218, "orbital_days": 30688.5, "gravity_ms2": 8.69, "escape_kms": 21.3, "temp_c": -195, "moons": 28, "eccentricity": 0.0472, "axial_tilt_deg": 97.77, "color": "#06b6d4"},
    "neptune": {"name": "Neptune", "type": "Ice Giant", "mass_kg": 1.0241e26, "radius_km": 24622.0, "au": 30.11, "orbital_days": 60195.0, "gravity_ms2": 11.15, "escape_kms": 23.5, "temp_c": -200, "moons": 16, "eccentricity": 0.0086, "axial_tilt_deg": 28.32, "color": "#2563eb"},
    "sun": {"name": "Sun", "type": "G2V Main-Sequence Star", "mass_kg": 1.9885e30, "radius_km": 696340.0, "au": 0.0, "orbital_days": 0.0, "gravity_ms2": 274.0, "escape_kms": 617.7, "temp_c": 5505, "moons": 0, "eccentricity": 0.0, "axial_tilt_deg": 7.25, "color": "#f97316"},
    "moon": {"name": "Moon", "type": "Natural Satellite (Earth I)", "mass_kg": 7.342e22, "radius_km": 1737.4, "au": 0.00257, "orbital_days": 27.322, "gravity_ms2": 1.622, "escape_kms": 2.38, "temp_c": -23, "moons": 0, "eccentricity": 0.0549, "axial_tilt_deg": 6.68, "color": "#cbd5e1"},
    "pluto": {"name": "Pluto", "type": "Dwarf Planet (Kuiper Belt)", "mass_kg": 1.303e22, "radius_km": 1188.3, "au": 39.48, "orbital_days": 90560.0, "gravity_ms2": 0.62, "escape_kms": 1.212, "temp_c": -229, "moons": 5, "eccentricity": 0.2488, "axial_tilt_deg": 122.53, "color": "#a8a29e"},
}

NUTRITION_DB: Dict[str, Dict] = {
    "apple": {"name": "Apple (raw, with skin)", "serving_g": 182, "serving_label": "1 medium apple (182 g)", "kcal": 95, "protein_g": 0.5, "carbs_g": 25.1, "fiber_g": 4.4, "sugar_g": 18.9, "fat_g": 0.3, "vitamin_c_mg": 8.4, "potassium_mg": 195},
    "banana": {"name": "Banana (raw)", "serving_g": 118, "serving_label": "1 medium banana (118 g)", "kcal": 105, "protein_g": 1.3, "carbs_g": 27.0, "fiber_g": 3.1, "sugar_g": 14.4, "fat_g": 0.4, "vitamin_c_mg": 10.3, "potassium_mg": 422},
    "egg": {"name": "Chicken Egg (whole, boiled)", "serving_g": 50, "serving_label": "1 large egg (50 g)", "kcal": 78, "protein_g": 6.3, "carbs_g": 0.6, "fiber_g": 0.0, "sugar_g": 0.6, "fat_g": 5.3, "vitamin_c_mg": 0.0, "potassium_mg": 63},
    "chicken breast": {"name": "Chicken Breast (cooked, skinless)", "serving_g": 100, "serving_label": "100 g", "kcal": 165, "protein_g": 31.0, "carbs_g": 0.0, "fiber_g": 0.0, "sugar_g": 0.0, "fat_g": 3.6, "vitamin_c_mg": 0.0, "potassium_mg": 256},
    "salmon": {"name": "Atlantic Salmon (cooked)", "serving_g": 100, "serving_label": "100 g", "kcal": 206, "protein_g": 22.1, "carbs_g": 0.0, "fiber_g": 0.0, "sugar_g": 0.0, "fat_g": 12.4, "vitamin_c_mg": 3.7, "potassium_mg": 384},
    "avocado": {"name": "Avocado (raw)", "serving_g": 150, "serving_label": "1 medium avocado (150 g)", "kcal": 240, "protein_g": 3.0, "carbs_g": 12.8, "fiber_g": 10.1, "sugar_g": 1.0, "fat_g": 22.0, "vitamin_c_mg": 15.0, "potassium_mg": 728},
    "oats": {"name": "Rolled Oats (dry)", "serving_g": 100, "serving_label": "100 g", "kcal": 389, "protein_g": 16.9, "carbs_g": 66.3, "fiber_g": 10.6, "sugar_g": 0.0, "fat_g": 6.9, "vitamin_c_mg": 0.0, "potassium_mg": 429},
    "rice": {"name": "White Rice (cooked)", "serving_g": 158, "serving_label": "1 cup cooked (158 g)", "kcal": 205, "protein_g": 4.3, "carbs_g": 44.5, "fiber_g": 0.6, "sugar_g": 0.1, "fat_g": 0.4, "vitamin_c_mg": 0.0, "potassium_mg": 55},
    "almonds": {"name": "Almonds (raw)", "serving_g": 28, "serving_label": "1 oz / ~23 almonds (28 g)", "kcal": 164, "protein_g": 6.0, "carbs_g": 6.1, "fiber_g": 3.5, "sugar_g": 1.2, "fat_g": 14.2, "vitamin_c_mg": 0.0, "potassium_mg": 208},
    "coffee": {"name": "Black Coffee (brewed)", "serving_g": 240, "serving_label": "1 cup (240 mL)", "kcal": 2, "protein_g": 0.3, "carbs_g": 0.0, "fiber_g": 0.0, "sugar_g": 0.0, "fat_g": 0.0, "vitamin_c_mg": 0.0, "potassium_mg": 116},
    "dark chocolate": {"name": "Dark Chocolate (70–85% cacao)", "serving_g": 28, "serving_label": "1 oz (28 g)", "kcal": 170, "protein_g": 2.2, "carbs_g": 13.0, "fiber_g": 3.1, "sugar_g": 6.8, "fat_g": 12.1, "vitamin_c_mg": 0.0, "potassium_mg": 203},
    "milk": {"name": "Whole Milk", "serving_g": 244, "serving_label": "1 cup (244 g)", "kcal": 149, "protein_g": 7.7, "carbs_g": 11.7, "fiber_g": 0.0, "sugar_g": 12.3, "fat_g": 8.0, "vitamin_c_mg": 0.0, "potassium_mg": 322},
    "spinach": {"name": "Spinach (raw)", "serving_g": 100, "serving_label": "100 g", "kcal": 23, "protein_g": 2.9, "carbs_g": 3.6, "fiber_g": 2.2, "sugar_g": 0.4, "fat_g": 0.4, "vitamin_c_mg": 28.1, "potassium_mg": 558},
    "pizza": {"name": "Cheese Pizza (1 regular slice)", "serving_g": 107, "serving_label": "1 slice (107 g)", "kcal": 285, "protein_g": 12.2, "carbs_g": 35.6, "fiber_g": 2.5, "sugar_g": 3.8, "fat_g": 10.4, "vitamin_c_mg": 1.5, "potassium_mg": 184},
}

PEOPLE_DB: Dict[str, Dict] = {
    "leonhard euler": {"name": "Leonhard Euler", "born": "1707-04-15", "died": "1783-09-18", "nationality": "Swiss", "fields": "Mathematics, Physics, Astronomy", "famous_for": "Euler's identity e^(iπ) + 1 = 0, graph theory, calculus of variations, fluid dynamics", "equation": "e^{i\\pi} + 1 = 0", "quote": "Read Euler, read Euler, he is the master of us all. — Laplace"},
    "carl friedrich gauss": {"name": "Carl Friedrich Gauss", "born": "1777-04-30", "died": "1855-02-23", "nationality": "German", "fields": "Mathematics, Astronomy, Physics", "famous_for": "Disquisitiones Arithmeticae, Gaussian distribution, Gauss's law, non-Euclidean geometry", "equation": "\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}", "quote": "Mathematics is the queen of the sciences."},
    "srinivasa ramanujan": {"name": "Srinivasa Ramanujan", "born": "1887-12-22", "died": "1920-04-26", "nationality": "Indian", "fields": "Pure Mathematics, Number Theory", "famous_for": "Partition functions, mock theta functions, Ramanujan-Hardy 1729 taxicab number, infinite series for π", "equation": "\\frac{1}{\\pi} = \\frac{2\\sqrt{2}}{9801}\\sum_{k=0}^{\\infty}\\frac{(4k)!(1103+26390k)}{(k!)^4 396^{4k}}", "quote": "An equation means nothing to me unless it expresses a thought of God."},
    "albert einstein": {"name": "Albert Einstein", "born": "1879-03-14", "died": "1955-04-18", "nationality": "German / Swiss / American", "fields": "Theoretical Physics", "famous_for": "Special & General Relativity, Photoelectric Effect, Brownian Motion, Mass-Energy Equivalence", "equation": "G_{\\mu\\nu} + \\Lambda g_{\\mu\\nu} = \\frac{8\\pi G}{c^4} T_{\\mu\\nu}", "quote": "Everything should be made as simple as possible, but not simpler."},
    "isaac newton": {"name": "Sir Isaac Newton", "born": "1643-01-04", "died": "1727-03-31", "nationality": "English", "fields": "Physics, Mathematics, Astronomy", "famous_for": "Laws of Motion, Universal Gravitation, Calculus (Fluxions), Optics", "equation": "F = G\\frac{m_1 m_2}{r^2}", "quote": "If I have seen further it is by standing on the shoulders of Giants."},
    "emmy noether": {"name": "Emmy Noether", "born": "1882-03-23", "died": "1935-04-14", "nationality": "German", "fields": "Abstract Algebra, Theoretical Physics", "famous_for": "Noether's Theorem (every continuous symmetry yields a conservation law), ring & ideal theory", "equation": "\\delta S = 0 \\implies \\partial_\\mu J^\\mu = 0", "quote": "My methods are really methods of working and thinking; this is why they have crept in everywhere anonymously."},
    "alan turing": {"name": "Alan Turing", "born": "1912-06-23", "died": "1954-06-07", "nationality": "British", "fields": "Computer Science, Mathematics, Cryptanalysis", "famous_for": "Turing machine, Church-Turing thesis, Enigma decryption, Turing test, morphogenesis", "equation": "\\text{Halting Problem: } \\nexists\\, H(P, x)", "quote": "We can only see a short distance ahead, but we can see plenty there that needs to be done."},
    "ada lovelace": {"name": "Ada Lovelace", "born": "1815-12-10", "died": "1852-11-27", "nationality": "British", "fields": "Mathematics, Computing", "famous_for": "First published computer algorithm (Bernoulli numbers for Babbage's Analytical Engine)", "equation": "B_n = -\\frac{1}{n+1}\\sum_{k=0}^{n-1}\\binom{n+1}{k} B_k", "quote": "That brain of mine is something more than merely mortal; as time will show."},
    "marie curie": {"name": "Marie Skłodowska Curie", "born": "1867-11-07", "died": "1934-07-04", "nationality": "Polish / French", "fields": "Physics, Chemistry", "famous_for": "Pioneering research on radioactivity, discovery of Polonium and Radium, first two-time Nobel laureate", "equation": "N(t) = N_0 e^{-\\lambda t}", "quote": "Nothing in life is to be feared, it is only to be understood."},
    "richard feynman": {"name": "Richard P. Feynman", "born": "1918-05-11", "died": "1988-02-15", "nationality": "American", "fields": "Quantum Electrodynamics, Theoretical Physics", "famous_for": "Path integral formulation, Feynman diagrams, quantum computing vision, superfluidity", "equation": "K(b,a) = \\int \\mathcal{D}[x(t)]\\, e^{\\frac{i}{\\hbar} S[x(t)]}", "quote": "What I cannot create, I do not understand."},
}

HISTORY_EVENTS: List[Dict] = [
    {"year": -300, "title": "Euclid writes Elements", "domain": "Mathematics", "summary": "Axiomatic foundation of plane geometry and number theory in Alexandria."},
    {"year": 820, "title": "Al-Khwarizmi publishes Al-Jabr", "domain": "Mathematics", "summary": "Systematic solution of linear and quadratic equations; origin of the word 'algebra'."},
    {"year": 1687, "title": "Newton publishes Principia Mathematica", "domain": "Physics", "summary": "Unifies terrestrial and celestial mechanics under universal gravitation and calculus."},
    {"year": 1736, "title": "Euler solves Seven Bridges of Königsberg", "domain": "Mathematics", "summary": "Birth of graph theory and topology."},
    {"year": 1869, "title": "Mendeleev publishes Periodic Table", "domain": "Chemistry", "summary": "Predicts undiscovered elements based on periodic atomic weight patterns."},
    {"year": 1905, "title": "Einstein's Annus Mirabilis", "domain": "Physics", "summary": "Four landmark papers: photoelectric effect, Brownian motion, special relativity, E=mc²."},
    {"year": 1936, "title": "Turing publishes On Computable Numbers", "domain": "Computer Science", "summary": "Defines the universal Turing machine and modern foundations of computation."},
    {"year": 1953, "title": "Structure of DNA Double Helix", "domain": "Biology", "summary": "Franklin, Watson, and Crick elucidate base-pair double-helix structure."},
    {"year": 1969, "title": "Apollo 11 Moon Landing", "domain": "Space & Engineering", "summary": "First crewed landing on the Moon on July 20, 1969."},
    {"year": 1989, "title": "World Wide Web Proposed at CERN", "domain": "Computing", "summary": "Tim Berners-Lee outlines hypertext information architecture."},
    {"year": 2012, "title": "Higgs Boson Discovered at CERN LHC", "domain": "Physics", "summary": "ATLAS & CMS confirm ~125 GeV scalar boson completing Standard Model."},
    {"year": 2015, "title": "LIGO Detects Gravitational Waves", "domain": "Astrophysics", "summary": "GW150914 confirms binary black hole merger ripples in spacetime."},
]

MATH_CONSTANTS: Dict[str, Dict] = {
    "pi": {"symbol": "π", "latex": "\\pi", "name": "Archimedes' constant (Pi)", "sympy": "pi", "desc": "Ratio of a circle's circumference to its diameter in Euclidean geometry."},
    "e": {"symbol": "e", "latex": "e", "name": "Euler's number", "sympy": "E", "desc": "Base of the natural logarithm; lim_{n→∞} (1 + 1/n)^n."},
    "phi": {"symbol": "φ", "latex": "\\varphi", "name": "Golden ratio", "sympy": "(1 + sqrt(5))/2", "desc": "(1 + √5)/2; positive solution to x² - x - 1 = 0."},
    "golden ratio": {"symbol": "φ", "latex": "\\varphi", "name": "Golden ratio", "sympy": "(1 + sqrt(5))/2", "desc": "(1 + √5)/2; ubiquitous in Fibonacci ratios and phyllotaxis."},
    "euler gamma": {"symbol": "γ", "latex": "\\gamma", "name": "Euler-Mascheroni constant", "sympy": "EulerGamma", "desc": "Limiting difference between the harmonic series and natural logarithm."},
    "catalan": {"symbol": "G", "latex": "G", "name": "Catalan's constant", "sympy": "Catalan", "desc": "Alternating sum ∑ (-1)^n / (2n+1)² ≈ 0.91596559."},
    "i": {"symbol": "i", "latex": "i", "name": "Imaginary unit", "sympy": "I", "desc": "Principal square root of -1; satisfies i² = -1."},
}
