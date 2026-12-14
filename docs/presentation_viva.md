# ReviewRisk Presentation and Viva Preparation

## Suggested presentation sequence

1. State the problem: online product-review text can be computer-generated or original, while text alone cannot establish fraud or truth.
2. Present objectives and architecture: React UI, FastAPI service, saved ML artifacts, VADER sentiment, and SQLite history.
3. Describe the Salminen dataset, exact label mapping, audit, license attribution, and duplicate-aware partitions.
4. Explain the three-way output as binary classification plus a validation-derived uncertainty state.
5. Compare the saved Logistic Regression, serving Linear SVM, Random Forest, and restored DistilBERT results.
6. Explain that sentiment is independent; disclose Neutral F1 0.0649.
7. Demonstrate one individual review, a small CSV, dashboard/history, and exports with a temporary database.
8. End with evaluation scope, admin security limits, pending Ott evaluation, and future work.

## Key figures to present

- Salminen source records: 40,432; CG 20,216 and OR 20,216.
- Saved split: train 28,282; validation 6,061; test 6,062. Test support is CG 3,029 and OR 3,033.
- Serving model: TF-IDF + calibrated Linear SVM; test accuracy 0.9452 and macro-F1 0.9452.
- Logistic Regression macro-F1 0.9302; Random Forest macro-F1 0.8451; restored DistilBERT macro-F1 0.5027.
- VADER sentiment: accuracy 0.7593, macro-F1 0.4206, Neutral F1 0.0649 against rating-derived weak labels.
- Suspicious is a calibrated uncertainty/abstention output, not a training label.

## Thirty likely BE CSE viva questions and answers

### 1. What problem does ReviewRisk address?

It provides an interface that estimates whether review text resembles the Computer Generated or Original Review classes in a selected product-review corpus. It also presents independent sentiment and history functions. It cannot establish intent or factual truth.

### 2. What are the main application components?

The frontend is React with Vite. It calls a FastAPI backend, which loads saved Python ML artifacts, performs inference, analyzes sentiment, and persists results in SQLite. Playwright exercises the browser-to-API workflows.

### 3. What do CG and OR mean?

In the Salminen corpus, CG means Computer Generated and OR means Original Review. The model uses CG=0 and OR=1. These source labels do not universally mean fraudulent and authentic.

### 4. Why avoid describing every CG review as fraudulent?

The corpus label describes how the review was produced or collected for that dataset. It does not prove malicious intent, policy violation, or whether a claim is factually true.

### 5. Is authenticity a three-class supervised learning problem?

No. The training labels are binary CG and OR. The UI adds a third Suspicious state when calibrated uncertainty calls for abstention; there are no Suspicious gold labels in the training corpus.

### 6. How is Suspicious produced by the serving SVM?

The SVM's split-conformal uncertainty bounds are calibrated on validation data. Probabilities from 0.325475 through 0.674525 P(CG) map to Suspicious under the saved decision procedure. This interval is not a learned third class.

### 7. What is the difference between risk and confidence?

Risk is the calibrated P(CG) multiplied by 100. Confidence is the larger of P(CG) and P(OR), multiplied by 100. Risk points toward the CG class; confidence measures how concentrated the two-class distribution is.

### 8. Why can a high confidence score still be a high risk score?

If the model assigns high probability to CG, P(CG) is high and therefore risk is high; the maximum class probability is also high, so confidence can be high too. Confidence is not a measure of genuineness.

### 9. Which classifier serves the default application?

The configured default is the calibrated Linear SVM with a train-fitted TF-IDF vectorizer. The E2E harness also selects this classifier explicitly to make its test configuration deterministic.

### 10. Why was Linear SVM selected?

It had the highest macro-F1 on the fixed 607-row validation selection fold: 0.9605, compared with 0.9407 for Logistic Regression, 0.8698 for Random Forest, and 0.4822 for DistilBERT. The held-out test split was not used for selection.

### 11. How does TF-IDF represent text?

It converts token counts into weighted features. Terms frequent in a particular review but less common across the training corpus receive higher relative weight. The vectorizer is fitted on training text only and is reused at inference.

### 12. What does Logistic Regression contribute as a baseline?

It is a linear classifier that estimates class probabilities after calibration. It provides a simpler comparison against the margin-based SVM using the same train-fitted TF-IDF representation.

### 13. What features does the Random Forest baseline use?

It uses 128 fixed hashed word/bigram features and nine engineered linguistic features. Fixed-dimensional hashing avoids fitting a second large text vocabulary.

### 14. Why include DistilBERT, and what was its result?

It is a transformer-based comparison against sparse linear models. The restored checkpoint was evaluated but not fine-tuned for this run. Its held-out accuracy was 0.5836 and macro-F1 was 0.5027, materially below the SVM.

### 15. What are the source dataset fields?

The verified CSV columns are category, rating, label, and text_. The review text is unstructured prose. Rating and category are metadata, not authenticity targets.

### 16. How large is the dataset and what cleaning was recorded?

The source contains 40,432 rows with 20,216 examples per class. The audit records no missing or blank text, 12 exact duplicate rows after their first occurrence, 27 duplicate normalized texts after their first occurrence, and no normalized-text label conflicts.

### 17. What are the train, validation, and test sizes?

The saved split contains 28,282 training rows, 6,061 validation rows, and 6,062 test rows. Test labels are 3,029 CG and 3,033 OR.

### 18. How does the pipeline reduce duplicate leakage?

It removes exact normalized-text duplicates and uses word-trigram MinHash/LSH to find candidate near-duplicate pairs. Candidate pairs are checked with exact Jaccard similarity, and detected groups remain in one stratified split. LSH is approximate and does not guarantee semantic paraphrase detection.

### 19. Why report macro-F1 as well as accuracy?

Macro-F1 averages class-wise F1 equally, so a strong majority class cannot dominate it. This matters especially for the imbalanced rating-derived sentiment labels and for comparing per-class behavior.

### 20. What does the SVM confusion matrix show?

With true CG/OR as rows and predicted CG/OR as columns, it is [[2904, 125], [207, 2826]]. It records errors on this held-out Salminen split, not on all products or real-world reviews.

### 21. What do Brier score and ECE measure?

Brier score measures squared error of probability predictions for the CG target. Expected Calibration Error compares confidence levels with empirical accuracy across bins. The SVM recorded 0.0421 Brier and 0.0284 ECE on this test set; neither guarantees calibration after domain shift.

### 22. How is sentiment computed?

VADER applies a sentiment lexicon and rules to the text and maps its compound polarity score into Positive, Negative, or Neutral. It is independent of the authenticity model.

### 23. Why is Neutral sentiment a major limitation?

Neutral F1 is 0.0649 on the held-out test rows. The system was compared to weak labels derived from star ratings, and many neutral-rated texts may not be linguistically neutral. Neutral predictions should not be presented as reliable ground truth.

### 24. Why keep sentiment separate from authenticity?

Tone and review origin are different properties. A positive review may be original or generated, and a negative review may also be either. Sentiment is not used as an authenticity feature or label in the serving flow.

### 25. What happens during a review prediction?

FastAPI validates the text, calls the configured saved classifier and vectorizer, applies saved validation thresholds for the display category, computes VADER sentiment, builds explanations, checks for exact normalized-text matches in history, and persists the analysis.

### 26. How does CSV batch analysis work?

FastAPI parses an uploaded CSV with a text or text_ column, enforces size/row/text limits, predicts each row, returns row-level and aggregate results, and stores the rows with a batch identifier. The browser can export a detailed CSV.

### 27. What is stored in SQLite?

Review history includes review text, category, corpus prediction, probabilities, authenticity display, risk, confidence, sentiment, explanations, duplicate hash/signal, classifier/model version, batch ID, and timestamps. Demonstration data should use a dedicated temporary database.

### 28. How is admin authentication implemented and what are its limits?

One environment-configured username and PBKDF2-SHA256 password hash are verified at login. Five failed attempts per client address in 60 seconds return HTTP 429 with `Retry-After`. The API issues an eight-hour bearer token held in memory; logout revokes it in the active process, and the frontend stores it in sessionStorage. Rate-limit and revocation state are not shared across workers or restarts. There are no multi-user roles or production identity provider, so this remains a supervised-demo prototype.

### 29. What is the Ott evaluation status?

No Ott corpus evaluation has been run. It is a separate hotel-domain truthful/deceptive task. Its labels must not be merged with Salminen CG/OR labels without a documented harmonization method.

### 30. What are the main academic and future-work limitations?

The model is corpus-specific; external-domain evaluation is pending; Neutral sentiment is weak; DistilBERT underperformed the SVM in the recorded run; and admin authentication is a prototype. Future work includes obtaining suitable human-labeled sentiment data, a documented cross-domain evaluation, calibration monitoring, and production-grade identity/security controls.
