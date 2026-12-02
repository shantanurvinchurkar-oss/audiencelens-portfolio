# Synthetic Data Generation

Every consumer, household, brand, segment, and behavior in AudienceLens is invented by code in [`backend/app/synthetic/`](../backend/app/synthetic/). No real people, companies, or proprietary data are used.

## Run it

```bash
make seed                       # default: seed 42, 25,000 consumers
cd backend && uv run python -m app.synthetic.seed --seed 7 --consumers 50000
```

Same seed and size always produce identical data (verified by `tests/test_generator.py`).

## How it works

```mermaid
flowchart LR
  H[Households<br/>region · state · urbanicity<br/>income · size · children] --> C[Consumers<br/>1-2 adults per household<br/>age · generation · gender]
  C --> T[8 hidden traits<br/>z-scores from demographics + noise]
  T --> S[Segments<br/>top X% on a weighted trait score]
  T --> B[110 behaviors<br/>logistic probability then coin flip]
  T --> P[Purchase propensity<br/>frequency · online share]
```

1. **Households.** Region follows rough US population shares; state within region by weight. Income is log-normal, peaking mid-career and higher in urban and coastal areas. Children are most likely for heads aged 30-45.
2. **Consumers.** Each household contributes its head; some two-adult households add a partner of similar age, so `shared households` is meaningful.
3. **Hidden traits.** Eight traits, each standardized: digital affinity, price sensitivity, premium orientation, health orientation, eco values, need for convenience, brand loyalty, activity level. Each is a weighted mix of demographics plus noise. For example, digital affinity falls with age and rises in cities; price sensitivity falls with income and rises with children.
4. **Segments.** Each segment has a weighted trait score (weights in `catalog.py`). The top share of consumers by score qualifies, matching the segment's target prevalence. Consumers can qualify for several segments (43% do); 24% qualify for none.
5. **Behaviors.** Each behavior has a base rate and trait loadings. Probability = logistic(log-odds of base rate + Σ loading × trait). A loading of +0.8 roughly doubles the odds per standard deviation.
6. **Summary scores.** Purchase propensity (0-100), purchase frequency, and online shopping share derive from the same traits.

## Segments (seed 42, 25,000 consumers)

| Segment | Target share | Median household income | Mean age | Example over-indexing behavior (index) |
|---|---|---|---|---|
| Active Lifestyle Consumers | 18% | $74,900 | 43.4 | Cycles for fitness or commuting (215) |
| Value-Conscious Shoppers | 24% | $31,300 | 41.7 | Purchased Basecamp Basics (184) |
| Premium Product Enthusiasts | 15% | $137,350 | 50.0 | Purchased Oakhaven Living (325) |
| Digital-First Consumers | 22% | $56,050 | 33.9 | Buys new tech in the first months (201) |
| Health and Wellness Seekers | 20% | $79,600 | 46.9 | Purchased Vitalroot Supplements (217) |
| Brand Loyalists | 16% | $79,000 | 53.9 | Purchased Verdant Leaf Tea (182) |
| Convenience Shoppers | 21% | $59,900 | 39.0 | Uses grocery delivery (204) |
| Environmentally Conscious Consumers | 14% | $93,750 | 43.4 | Owns or plans to buy an EV (257) |

Population median household income: $59,500. Mean age: 46.4.

## Important caveat

These patterns exist because the generator was designed to produce them. They demonstrate the analytics; they are not findings about real consumers.

## Fictional names

Brand and integration names were invented for this project. Any resemblance to real companies is unintentional; open an issue and it will be renamed.
