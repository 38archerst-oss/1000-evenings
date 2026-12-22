# Australian restaurant menus and packaged South Asian meals

Collected 22 December 2026. 2314 menu items from 31 Sri Lankan, Nepali, Bangladeshi, Indian and Pakistani restaurants on Uber Eats Australia (Sydney, Melbourne, Brisbane), grouped into 69 dishes, plus 209 Australian packaged and ready meals with printed nutrition panels (Open Food Facts).

Regenerate: `cd tools/restaurants && python3 off_au.py && python3 parse_menus.py && python3 build.py && python3 make_report.py`.

## The short answer

- **No independent restaurant we found publishes kilojoules or calories.** Menus on Uber Eats Australia carry names, prices, descriptions and how many people liked each dish, but no nutrition. Australian menu labelling only applies to chains with 20 or more outlets in a state (or 50 nationally), and no South Asian chain is that big.
- **So menus give the app the names, not the numbers.** The list below is what restaurants in Australia actually call their dishes, how common each one is, and what it costs. This is what the photo AI should choose from when someone says the meal is from a restaurant.
- **The numbers come from two other places:** our home-recipe library, and Australian packaged meals, which must print a nutrition panel per 100 g.
- **Restaurant food is richer than both.** A study of 30 takeaway curries in Ireland found a chicken tikka masala meal averaged about 1,250 kcal and 91 g of fat, about three times a supermarket version (safefood, *What's in your Indian takeaway?*). The app should add a restaurant margin, and the founder's weighed restaurant meals can set its size.

## Dishes on Australian menus

*Restaurants* is how many of the menus list the dish. kcal values are per 100 g of the dish.

| Dish | Restaurants | Menu items | Typical price | What menus call it | Home recipe kcal | AU packaged kcal (n) |
|---|---|---|---|---|---|---|
| Biryani | 23 | 195 | $28 | Chicken Biryani; Lamb Biryani; Chicken 65 Biryani; Beef Biryani; Vegetable Biryani; Egg Biryani | 159 | 155 (9) |
| Chicken curry | 20 | 44 | $24 | Chicken Curry; Mango Chicken; Andhra Chicken Curry; Chicken Roast; Chicken Curry Tiffin; Traditional Chicken Curry | 106 | 125 (7) |
| Meat curry | 20 | 55 | $25 | Goat Curry; Lamb Curry; Beef Curry; Mutton Fry; Gongura Goat Curry; Peppered Lamb Curry | 221 | 121 (5) |
| Fried rice | 19 | 92 | $23 | Chicken Fried Rice; Egg Fried Rice; Vegetable Fried Rice; Mixed Fried Rice; Veg Fried Rice; Fried Rice |  |  |
| Plain rice | 18 | 19 | $6 | Plain Rice; Steamed Rice; Seasoned White Basmati Rice; Plain Basmati Rice; White Rice; Saffron Basmati Rice |  | 140 (6) |
| Chaat street snack | 17 | 52 | $14 | Pani Puri; Samosa Chaat; Dahi Puri; Wai Wai Sadeko; Chatpate; Papdi Chaat |  |  |
| Fish curry | 17 | 37 | $27 | Fish Curry; Spicy Fish Curry; Fish Moali; Fish Bengali; Jaffna Style Fish Curry; Milky Fish Curry | 235 | 115 (1) |
| Dal | 16 | 31 | $20 | Dal Tadka; Daal Makhani; Dhal Curry; Dal Fry; Dal Makhani; Yellow Daal | 113 | 124 (9) |
| Lassi | 16 | 24 | $7 | Mango Lassi; Sweet Lassi; Salty Lassi; Mango Lassi Bottle; Indrachowk Ko Lassi; Plain Lassi |  |  |
| Samosa | 16 | 18 | $8 | Samosa; Vegetable Samosa; Potato Samosa; Samosas; Mini Samosa; Chef'S Special Vegetable Samosa |  | 241 (7) |
| Flavoured rice | 15 | 26 | $7 | Jeera Rice; Saffron Rice; Yellow Rice; Peas Pulao; Coconut Rice; Pulao | 192 | 108 (1) |
| Gulab jamun | 15 | 16 | $8 | Gulab Jamun; Hot Gulab Jamun; Kalo Jam |  |  |
| Vegetable curry | 15 | 33 | $20 | Aloo Matar; Bhindi Masala; Mixed Vegetable Curry; Vegetable Curry; Soy Meat And Jackfruit Curry; Eggplant Curry | 105 | 114 (8) |
| Butter chicken | 14 | 19 | $24 | Butter Chicken; Butter Chicken Scramble Egg; Cheesy Butter Chicken; Butter Chicken With Rice; Butter Chicken Curry; Punjabi Butter Chicken | 148 | 146 (25) |
| Prawn curry | 13 | 16 | $28 | Prawn Malai Curry; Prawn Masala; Prawn Malabar; Prawns Curry; Jaffna Style Prawn Curry; Prawn Curry Mild |  |  |
| Raita | 13 | 13 | $4 | Raita; Borhani; Borhani - Mint Yoghurt Drink; Cucumber Raita; Cucumber And Yoghurt Raita; Mint Raita |  |  |
| Roti | 13 | 27 | $7 | Tandoori Roti; Egg Roti; Plain Roti; Roti Bread; Garlic Roti; Roti | 265 | 304 (17) |
| Saag palak | 13 | 35 | $23 | Palak Paneer; Aloo Palak; Chicken Saag; Lamb Saag; Chicken Saagwala; Beef Saag | 174 | 133 (9) |
| Naan | 12 | 62 | $7 | Garlic Naan; Cheese Naan; Plain Naan; Butter Naan; Cheese And Garlic Naan; Keema Naan |  | 276 (11) |
| Paneer curry | 12 | 34 | $23 | Paneer Butter Masala; Paneer 65; Shahi Paneer; Paneer Tikka; Mattar Paneer; Paneer Masala | 174 |  |
| Tandoori kebab | 12 | 52 | $20 | Chicken Tikka; Tandoori Chicken; Boti Kebab; Tandoori Chicken Full; Tandoori Chicken Half; Chicken Malai Boti |  | 128 (4) |
| Tikka masala | 12 | 20 | $26 | Chicken Tikka Masala; Paneer Tikka Masala; Chicken Lababdar Masala; Chicken Tikka Masala Curry; Soya Tikka Masala; Badaami Chicken Tikka Masala | 148 | 122 (6) |
| Indo chinese | 11 | 74 | $23 | Chicken Manchurian; Chilli Chicken; Chicken 65; Chilli Paneer; Chicken 65 Dosa; Gobi Manchurian |  |  |
| Other curry | 11 | 20 | $22 | Mix Seafood Curry; Pork Black Curry; Soya Curry Tiffin; Galle Style Black Pork Curry; Sri Lankan Rice And Curry; Green Bean Curry |  | 248 (4) |
| Korma | 10 | 26 | $26 | Lamb Korma; Chicken Korma; Beef Korma; Vegetable Korma; Malai Kofta; Mix Vegetable Korma |  | 132 (16) |
| Rasmalai | 10 | 10 | $9 | Rasmalai; Rasgulla; Roshogolla; Ras Malai |  |  |
| Chowmein | 9 | 22 | $22 | Chicken Chow Mein; Buffalo Chow Mein; Vegetable Chow Mein; Chicken Chowmein; Vegetarian Chowmein; Veg Chow Mein |  |  |
| Rogan josh | 9 | 10 | $25 | Lamb Rogan Josh; Mutton Rogan Josh; Goat Rogan Josh; Beef Rogan Josh | 221 | 124 (23) |
| Short eats | 9 | 16 | $15 | Spring Roll; Lamb Cutlets; Chicken Roll; Mutton Roll; Fish Cutlet; Sri Lankan Patties |  |  |
| Dosa | 8 | 153 | $20 | Masala Dosa; Plain Dosa; Onion Dosa; Mysore Masala Dosa; Chicken Dosa; Paneer Dosa | 182 |  |
| Karahi | 8 | 21 | $27 | Kadai Chicken; Kadai Paneer; Chicken Karahi; Mutton Karahi; Lamb Kadai; Beef Kadai |  |  |
| Momo | 8 | 87 | $22 | Chicken Momo; Momo Platter; Buffalo Momo; Chicken Chilli Momo; Chicken Steamed Momo; Mutton Steamed Momo | 214 | 170 (4) |
| Noodles | 8 | 40 | $25 | Chicken Noodles; Egg Noodles; Vegetable Noodles; Prawn Noodles; Schezwan Chicken Noodles; Schezwan Egg Noodles |  |  |
| Pakora | 8 | 22 | $13 | Vegetable Pakora; Punugulu; Cut Mirchi; Onion Bhaji; Prawn Pakora; Chicken Pakora |  | 277 (1) |
| Paratha | 8 | 11 | $8 | Paratha; Parotta; Plain Paratha; Nepalese Paratha; Mughlai Paratha; Chicken Mughlai Paratha | 337 | 257 (5) |
| Vindaloo | 8 | 25 | $25 | Lamb Vindaloo; Chicken Vindaloo; Beef Vindaloo; Fish Vindaloo; Prawn Vindaloo; Prawns Vindaloo |  | 126 (2) |
| Pappadum | 7 | 7 | $4 | Papadams; Pappadums; Papadam; Crispy Papadums; 5 Papadums |  | 314 (1) |
| Choila | 6 | 14 | $18 | Chicken Choila Set; Chicken Choila; Soya Beans Choila Set; Veg Choila Set; Buff Choila Set; Buffalo Choila |  |  |
| Idli | 6 | 36 | $15 | Idly; Sambar Idly; Ghee Podi Idly; Plain Idly; Ghee Idly; Double Idly And Vada | 144 |  |
| Jhol momo | 6 | 15 | $18 | Chicken Jhol Momo; Mutton Jhol Momo; Vegetarian Jhol Momo; Jhol Momo; Jhol Momo Chicken; Jhol Momo Paneer | 214 |  |
| Kheer | 6 | 6 | $6 | Double Ka Meetha; Firni; Shahi Firni; Kheer | 165 |  |
| Kottu | 6 | 31 | $25 | Kottu Roti; Prawns And Calamari Kottu; Creamy Cheese Kottu With Roast Chicken; Creamy Cheese Kottu With Prawns And Calamari; Chicken Kothu String Hoppers; Chicken Kottu Roti | 213 |  |
| Madras | 5 | 13 | $24 | Chicken Madras; Lamb Madras; Beef Madras; Vegetable Madras; Fish Madras; Prawns Madras |  | 142 (8) |
| Vada | 5 | 14 | $15 | Ulunthu Vada; Sambar Vada; Dahi Vada; Medu Vada; Palak Vada; Medhu Vada |  |  |
| Chana masala | 4 | 4 | $25 | Channa Masala; Chickpeas Curry Pot; Chole Masala; Chana Masala | 105 | 119 (9) |
| Devilled meat | 4 | 17 | $26 | Devilled Chicken; Prawn Devilled Hotplate; Chicken Devilled Hotplate; Beef Devilled Hotplate; Squid Devilled Hotplate; Devilled Chicken Fried Rice |  |  |
| Haleem | 4 | 4 | $17 | Haleem; Kuzi Haleem; Chicken Haleem |  |  |
| Jalfrezi | 4 | 6 | $27 | Chicken Jalfrezi; Vegetable Jalfrezi; Fish Jalfrezi; Prawn Jalfrezi |  |  |
| Khichuri | 4 | 8 | $21 | Bhuna Khichuri; Plain Khichuri; Beef Bhuna Khichuri; Chicken Bhuna Khichuri; Bhuna Khichuri With Meat; Bhuna Fish Khichuri Deal | 152 | 88 (2) |
| Rezala | 4 | 8 | $24 | Beef Rezala; Goat Rezala; Goat Rezala Special; Beef Rezala Special; Rezala; Rezala Meat Curry Deal |  |  |
| Sambar | 4 | 5 | $13 | Sambar Rice; Sambar; Sambar Rice With Papad | 69 |  |
| Upma | 4 | 7 | $7 | Rava Kesari; Vegetable Upma; Tomato Bath Upma; Pineapple Kesari; Upma; Upma Pesarattu | 173 |  |
| Bhorta | 3 | 11 | $8 | Baingan Bharta; Bhorta Meal; Bhorta Deal; Aloo Bhorta; Eggplant Bhorta; Beans Bhorta | 61 |  |
| Bhuna | 3 | 4 | $26 | Beef Kolija Bhuna; Beef Kala Bhuna With Polao; Special Fish Bhuna; Bhuna Goat | 171 |  |
| Lamprais | 3 | 6 | $20 | Lamprais; Lamprais Rice; Vegetable Lamprais |  |  |
| Nihari | 3 | 7 | $27 | Beef Nihari; Lamb Nihari; Lamb Shank Nihari With Maghaz; Beef Maghaz Nihari; Lamb Shank Nihari |  |  |
| Pol sambol | 3 | 3 | $8 | Coconut Sambal; Chilli Sambal; Coconut Sambol |  |  |
| String hoppers | 3 | 5 | $15 | String Hoppers; String Hopper Meal; Red String Hoppers Pack; White String Hoppers Pack | 197 |  |
| Thukpa | 3 | 7 | $25 | Chicken Thukpa; Veg Thukpa; Buffalo Thukpa; Mixed Thukpa; Vege Thukpa; Thukpa |  |  |
| Watalappam | 3 | 3 | $8 | Watalappam; Watallapam |  |  |
| Aloo achar | 2 | 2 | $16 | Mustang Aloo | 212 |  |
| Bara | 2 | 6 | $18 | Plain Bara; Mix Bara; Chicken Keema Bara; Egg Bara; Keema Bara |  |  |
| Pav bhaji | 2 | 2 | $19 | Pav Bhaji |  |  |
| Pol roti | 2 | 2 | $18 | Coconut Roti | 284 |  |
| Wambatu moju | 2 | 2 | $14 | Eggplant Moju; Pickled Eggplant Moju | 176 |  |

Dishes listed by only one restaurant are in `tools/restaurants/library/menu_dishes.csv`.

## Australian packaged meals by dish

Median per 100 g, from the nutrition panel printed on the pack.

| Dish | Products | kcal | Carbs | Fibre | Protein | Fat | Sodium |
|---|---|---|---|---|---|---|---|
| Butter chicken | 25 | 146 | 9.6 g | 1.1 g | 8.9 g | 8.0 g | 312 mg |
| Rogan josh | 23 | 124 | 13.2 g | 1.1 g | 8.2 g | 3.8 g | 202 mg |
| Roti | 17 | 304 | 45.1 g | 3.8 g | 8.0 g | 7.6 g | 480 mg |
| Korma | 16 | 132 | 9.3 g | 1.3 g | 8.5 g | 4.8 g | 320 mg |
| Naan | 11 | 276 | 46.1 g | 2.7 g | 8.2 g | 6.2 g | 458 mg |
| Biryani | 9 | 155 | 13.9 g | 0.9 g | 6.3 g | 6.3 g | 316 mg |
| Chana masala | 9 | 119 | 11.0 g | 3.7 g | 3.5 g | 3.6 g | 327 mg |
| Dal | 9 | 124 | 13.1 g | 1.7 g | 5.2 g | 2.7 g | 220 mg |
| Saag palak | 9 | 133 | 5.6 g | 1.0 g | 8.7 g | 7.9 g | 270 mg |
| Madras | 8 | 142 | 14.9 g | 1.6 g | 10.3 g | 6.1 g | 287 mg |
| Paneer cheese | 8 | 269 | 2.5 g | 1.0 g | 20.4 g | 19.4 g | 48 mg |
| Vegetable curry | 8 | 114 | 13.9 g | 2.4 g | 3.3 g | 3.5 g | 224 mg |
| Chicken curry | 7 | 125 | 7.7 g | 1.6 g | 9.9 g | 3.8 g | 181 mg |
| Samosa | 7 | 241 | 30.0 g | 2.5 g | 5.8 g | 10.1 g | 440 mg |
| Plain rice | 6 | 140 | 30.2 g | 1.2 g | 3.4 g | 0.8 g | 6 mg |
| Tikka masala | 6 | 122 | 7.5 g | 2.0 g | 6.7 g | 6.1 g | 423 mg |
| Meat curry | 5 | 121 | 12.7 g | 1.2 g | 8.6 g | 3.6 g | 130 mg |
| Paratha | 5 | 257 | 43.9 g | 3.6 g | 6.2 g | 10.0 g | 537 mg |
| Momo | 4 | 170 | 2.7 g |  | 11.6 g | 12.4 g | 240 mg |
| Other curry | 4 | 248 | 33.5 g | 11.1 g | 11.3 g | 6.7 g | 417 mg |
| Tandoori kebab | 4 | 128 | 10.6 g | 1.9 g | 12.5 g | 5.1 g | 303 mg |
| Khichuri | 2 | 88 | 11.5 g | 2.0 g | 2.5 g | 3.5 g | 394 mg |
| Vindaloo | 2 | 126 | 4.1 g |  | 12.8 g | 6.3 g | 428 mg |
| Aloo gobi | 1 | 124 | 14.4 g | 0.5 g | 2.7 g | 6.1 g | 138 mg |
| Fish curry | 1 | 115 | 11.4 g | 1.1 g | 8.3 g | 3.8 g |  |
| Flavoured rice | 1 | 108 | 6.1 g |  | 12.9 g | 3.8 g | 364 mg |
| Pakora | 1 | 277 | 15.4 g | 6.4 g | 6.4 g | 19.9 g | 296 mg |
| Pappadum | 1 | 314 | 56.1 g |  | 19.3 g | 0.0 g | 2789 mg |

Every product, with brand and barcode: `tools/restaurants/library/au_packaged.csv`.

## How this helps the app

1. **A restaurant dish list for the photo AI.** When a user says "restaurant" or "takeaway", the AI picks from these names (kottu, lamprais, jhol momo, kacchi biryani, masala dosa) instead of guessing.
2. **Portion clues.** Some menus state weights or piece counts (for example 8 or 10 momos a plate). These are in the CSV.
3. **A restaurant margin.** Start the estimate from the home recipe or packaged value per 100 g, then add a margin for restaurant oil and cream. The founder's weighed takeaway meals in the Weighed Meals Log are the way to set that margin honestly.

## Weak spots

- Uber Eats shows each restaurant's own wording, so the grouping into dishes uses keyword rules (`dish_map.py`). Odd names end up in "other".
- The restaurants are the ones search engines showed first, mostly in Sydney and Melbourne. They are a sample, not every restaurant.
- Open Food Facts is filled in by volunteers. Packs are Australian (barcodes starting 93), but a few values may be typed wrong; values outside 20–600 kcal per 100 g were dropped.
- Packaged meals are leaner than restaurant food, and home recipes vary. Neither is a restaurant measurement.

## Sources and licences

- Packaged nutrition: Open Food Facts (openfoodfacts.org), licensed under the Open Database Licence (ODbL). `au_packaged.csv` is a derived database and must keep this credit and licence if shared.
- Menus: public Uber Eats Australia store pages. The item-level file with restaurants' own descriptions (`menu_items.csv`) stays on this computer and out of git; only the grouped dish names, counts and median prices are committed.
- Restaurant margin evidence: safefood (Ireland), *What's in your Indian takeaway?* (30 takeaway and 43 supermarket curries analysed).
