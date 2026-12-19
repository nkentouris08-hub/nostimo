# Summarise a generate-recipes JSON response: tiers, totals, units, sources, step counts.
import json, sys
d = json.load(open(sys.argv[1]))
print('cached', d.get('cached'), d.get('error', ''))
for r in d.get('recipes', []):
    steps = sorted(r['recipe_steps'], key=lambda s: s['position'])
    print(f"\n[{r['cost_tier']}] {r['title']}  total={r['total_cost']} pp={r['cost_per_person']} kcal={r['kcal']} P{r['protein_g']} C{r['carbs_g']} F{r['fat_g']} Fi{r['fibre_g']} time={r['prep_min']}+{r['cook_min']} steps={len(steps)} ings={len(r['recipe_ingredients'])}")
    for i in sorted(r['recipe_ingredients'], key=lambda x: x['position']):
        print(f"   {i['name'][:30]:30} {i['quantity']:>7} {i['unit']:5} €{i['est_price']:<6} {i['price_source'][:4]} {'opt' if i['optional'] else ''}{'' if i['ingredient_id'] else ' NOMATCH'}")
    print('   longest step:', max(steps, key=lambda s: len(s['text']))['text'][:240])
