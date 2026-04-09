;;; ============================================================
;;; AMC Movie Theater Outing Advisor — CLIPS Knowledge Base
;;; CMSI 627 — Knowledge-Based Systems, LMU
;;; Team: Yash Patel, Divykumar Patel, Kevin Perez
;;;
;;; Architecture:
;;;   deftemplate theater-facts      — working memory per theater
;;;   deftemplate score-contribution — one fact per fired rule
;;;   deftemplate discarded          — hard-constraint eliminations
;;;   deftemplate score-total        — aggregated score per theater (CLIPS-computed)
;;;   deftemplate theater-rank       — final rank per theater (CLIPS-computed)
;;;
;;; All scoring rules check (not (discarded ...)) so a theater
;;; eliminated by a hard constraint never accumulates score.
;;; Hard constraints use salience 100 to fire first.
;;;
;;; After env.run() the bridge calls:
;;;   (aggregate-scores)  — sums score-contribution facts per theater → score-total
;;;   (assign-ranks)      — counts higher-scoring competitors → theater-rank
;;; This keeps ALL reasoning (scoring + aggregation + ranking) inside CLIPS.
;;; ============================================================


;;; ── Working Memory Templates ─────────────────────────────────

(deftemplate theater-facts
  "One fact per candidate theater — populated by clips_bridge.py"
  (slot theaterId             (type STRING))
  (slot chain                 (type STRING)  (default "AMC"))
  (slot distanceMiles         (type FLOAT)   (default 999.0))
  (slot rating                (type FLOAT)   (default 0.0))
  (slot reviewCount           (type INTEGER) (default 0))
  (slot nextShowtimeMinutes   (type INTEGER) (default -1))   ; -1 means none
  (slot showtimeCountToday    (type INTEGER) (default 0))
  (slot showtimesAvailable    (type SYMBOL)  (allowed-symbols TRUE FALSE) (default FALSE))
  (slot preferredFormatAvailable (type SYMBOL) (allowed-symbols TRUE FALSE) (default FALSE))
  (slot hasIMAX               (type SYMBOL)  (allowed-symbols TRUE FALSE) (default FALSE))
  (slot hasDolby              (type SYMBOL)  (allowed-symbols TRUE FALSE) (default FALSE))
  (slot hasRecliners          (type SYMBOL)  (allowed-symbols TRUE FALSE) (default FALSE))
  (slot hasReservedSeating    (type SYMBOL)  (allowed-symbols TRUE FALSE) (default FALSE))
  (slot hasFamilyShowtime     (type SYMBOL)  (allowed-symbols TRUE FALSE) (default FALSE))
  (slot hasEveningShowtime    (type SYMBOL)  (allowed-symbols TRUE FALSE) (default FALSE))
  (slot groupType             (type STRING)  (default "solo"))
  (slot needsAccessibility    (type SYMBOL)  (allowed-symbols TRUE FALSE) (default FALSE))
  (slot withinTimeWindow      (type SYMBOL)  (allowed-symbols TRUE FALSE) (default TRUE))
)

(deftemplate score-contribution
  "Asserted once per rule that fires for a theater"
  (slot theaterId  (type STRING))
  (slot ruleId     (type STRING))
  (slot points     (type INTEGER))
  (slot reason     (type STRING))
  (slot category   (type STRING))
)

(deftemplate discarded
  "Asserted when a hard constraint eliminates a theater"
  (slot theaterId (type STRING))
  (slot reason    (type STRING))
)


;;; ════════════════════════════════════════════════════════════
;;; HARD CONSTRAINTS  (salience 100 — always fire first)
;;; ════════════════════════════════════════════════════════════

(defrule R-CONSTRAINT-AMC-ONLY
  "Eliminate any theater that is not part of the AMC chain."
  (declare (salience 100))
  (theater-facts (theaterId ?id) (chain ?c))
  (test (neq ?c "AMC"))
  =>
  (assert (discarded (theaterId ?id)
                     (reason "Not an AMC theater — excluded by chain constraint")))
)


;;; ════════════════════════════════════════════════════════════
;;; DISTANCE RULES
;;; ════════════════════════════════════════════════════════════

(defrule R-DISTANCE-VERY-CLOSE
  "Theater is within 2 miles of the user — highest proximity bonus."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id) (distanceMiles ?d&:(< ?d 2.0)))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_DISTANCE_VERY_CLOSE")
    (points     30)
    (reason     (str-cat "Very close - " ?d " mi away"))
    (category   "distance")))
)

(defrule R-DISTANCE-WITHIN-RADIUS
  "Theater is between 2 and 5 miles — comfortable driving range."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id) (distanceMiles ?d&:(and (>= ?d 2.0) (<= ?d 5.0))))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_DISTANCE_WITHIN_RADIUS")
    (points     15)
    (reason     (str-cat "Within comfortable range - " ?d " mi"))
    (category   "distance")))
)

(defrule R-DISTANCE-FAR-PENALTY
  "Theater is at or beyond 4.5 miles — near the outer radius boundary."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id) (distanceMiles ?d&:(>= ?d 4.5)))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_DISTANCE_FAR_PENALTY")
    (points     -5)
    (reason     (str-cat "Near the outer radius boundary - " ?d " mi"))
    (category   "distance")))
)


;;; ════════════════════════════════════════════════════════════
;;; QUALITY / RATING RULES
;;; ════════════════════════════════════════════════════════════

(defrule R-RATING-STRONG-SIGNAL
  "Rating >= 4.3 with at least 200 reviews — reliable quality signal."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id)
                 (rating     ?r&:(>= ?r 4.3))
                 (reviewCount ?rc&:(>= ?rc 200)))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_RATING_STRONG_SIGNAL")
    (points     25)
    (reason     (str-cat "Highly rated - " ?r "* from " ?rc " reviews"))
    (category   "quality")))
)

(defrule R-RATING-GOOD
  "Rating between 4.0 and 4.29 — above-average quality."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id)
                 (rating ?r&:(and (>= ?r 4.0) (< ?r 4.3))))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_RATING_GOOD")
    (points     15)
    (reason     (str-cat "Good rating - " ?r "*"))
    (category   "quality")))
)

(defrule R-SMALL-SAMPLE-PENALTY
  "Fewer than 50 reviews — rating is statistically unreliable."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id) (reviewCount ?rc&:(< ?rc 50)))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_SMALL_SAMPLE_PENALTY")
    (points     -10)
    (reason     (str-cat "Too few reviews to trust rating (" ?rc " reviews)"))
    (category   "quality")))
)


;;; ════════════════════════════════════════════════════════════
;;; SHOWTIME RULES
;;; ════════════════════════════════════════════════════════════

(defrule R-SHOWTIME-SOON
  "A show starts within 30 minutes — urgent opportunity."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id)
                 (nextShowtimeMinutes ?nsm&:(and (>= ?nsm 0) (<= ?nsm 30))))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_SHOWTIME_SOON")
    (points     20)
    (reason     (str-cat "Show starts in " ?nsm " min - grab your seat!"))
    (category   "showtime")))
)

(defrule R-SHOWTIME-CONVENIENT
  "A show starts between 31 and 90 minutes — good planning window."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id)
                 (nextShowtimeMinutes ?nsm&:(and (> ?nsm 30) (<= ?nsm 90))))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_SHOWTIME_CONVENIENT")
    (points     12)
    (reason     (str-cat "Convenient showtime in " ?nsm " min"))
    (category   "showtime")))
)

(defrule R-SHOWTIME-MANY-OPTIONS
  "8 or more showtimes remaining today — maximum scheduling flexibility."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id) (showtimeCountToday ?sc&:(>= ?sc 8)))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_SHOWTIME_MANY_OPTIONS")
    (points     10)
    (reason     (str-cat "Lots of options - " ?sc " showtimes remaining today"))
    (category   "showtime")))
)

(defrule R-SHOWTIME-FEW-OPTIONS
  "Fewer than 3 showtimes remaining — limited scheduling flexibility."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id)
                 (showtimesAvailable TRUE)
                 (showtimeCountToday ?sc&:(< ?sc 3)))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_SHOWTIME_FEW_OPTIONS")
    (points     -8)
    (reason     (str-cat "Limited showtimes today - only " ?sc " remaining"))
    (category   "showtime")))
)

(defrule R-MISSING-SHOWTIMES
  "No showtime data at all — recommendation quality is reduced."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id) (showtimesAvailable FALSE))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_MISSING_SHOWTIMES")
    (points     -12)
    (reason     "Showtime data unavailable - recommendation may be incomplete")
    (category   "data_quality")))
)


;;; ════════════════════════════════════════════════════════════
;;; FORMAT / PREFERENCE RULES
;;; ════════════════════════════════════════════════════════════

(defrule R-PREMIUM-FORMAT-MATCH
  "User's preferred format (IMAX / Dolby / Standard) is showing today."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id) (preferredFormatAvailable TRUE))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_PREMIUM_FORMAT_MATCH")
    (points     15)
    (reason     "Preferred format available at this theater")
    (category   "preference")))
)

(defrule R-IMAX-AVAILABLE
  "Theater has IMAX screens — premium large-format option."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id) (hasIMAX TRUE))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_IMAX_AVAILABLE")
    (points     8)
    (reason     "IMAX available")
    (category   "amenity")))
)

(defrule R-DOLBY-AVAILABLE
  "Theater has Dolby Cinema — premium audio/visual experience."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id) (hasDolby TRUE))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_DOLBY_AVAILABLE")
    (points     6)
    (reason     "Dolby Cinema available")
    (category   "amenity")))
)

(defrule R-RECLINERS
  "Theater has recliner seating — enhanced comfort."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id) (hasRecliners TRUE))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_RECLINERS")
    (points     5)
    (reason     "Recliner seating available")
    (category   "amenity")))
)


;;; ════════════════════════════════════════════════════════════
;;; GROUP TYPE RULES
;;; ════════════════════════════════════════════════════════════

(defrule R-GROUP-FAMILY
  "Family outing: PG/G showtime available before 8 PM."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id)
                 (groupType "family")
                 (hasFamilyShowtime TRUE))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_GROUP_FAMILY")
    (points     15)
    (reason     "Family-friendly showtimes available this afternoon")
    (category   "group")))
)

(defrule R-GROUP-DATE-EVENING
  "Date night: evening showtime (6 PM or later) is available."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id)
                 (groupType "couple")
                 (hasEveningShowtime TRUE))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_GROUP_DATE_EVENING")
    (points     10)
    (reason     "Evening showtimes available - great for a date night")
    (category   "group")))
)

(defrule R-GROUP-DATE-PREMIUM
  "Date night at an IMAX theater — premium experience."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id)
                 (groupType "couple")
                 (hasIMAX TRUE))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_GROUP_DATE_PREMIUM")
    (points     8)
    (reason     "Premium IMAX experience - ideal for a date")
    (category   "group")))
)

(defrule R-GROUP-FRIENDS-OPTIONS
  "Friends group: 5+ showtimes gives everyone flexibility."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id)
                 (groupType "friends")
                 (showtimeCountToday ?sc&:(>= ?sc 5)))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_GROUP_FRIENDS_OPTIONS")
    (points     8)
    (reason     "Plenty of options to pick from as a group")
    (category   "group")))
)


;;; ════════════════════════════════════════════════════════════
;;; ACCESSIBILITY RULES
;;; ════════════════════════════════════════════════════════════

(defrule R-ACCESSIBILITY-RESERVED
  "User needs accessible seating and theater has reserved seating."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id)
                 (needsAccessibility TRUE)
                 (hasReservedSeating TRUE))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_ACCESSIBILITY_RESERVED")
    (points     20)
    (reason     "Reserved seating available - supports accessibility needs")
    (category   "accessibility")))
)


;;; ════════════════════════════════════════════════════════════
;;; TIME WINDOW RULE
;;; ════════════════════════════════════════════════════════════

(defrule R-TIME-WINDOW-MATCH
  "A showtime falls within the user's requested time window."
  (not (discarded (theaterId ?id)))
  (theater-facts (theaterId ?id) (withinTimeWindow TRUE))
  =>
  (assert (score-contribution
    (theaterId  ?id)
    (ruleId     "R_TIME_WINDOW_MATCH")
    (points     12)
    (reason     "Show available within your requested time window")
    (category   "preference")))
)


;;; ════════════════════════════════════════════════════════════
;;; SCORE AGGREGATION & RANKING  (called by bridge after env.run)
;;;
;;; These deffunctions keep ALL reasoning inside CLIPS:
;;;   aggregate-scores → sums score-contribution facts → score-total facts
;;;   assign-ranks     → counts higher-scoring peers   → theater-rank facts
;;;
;;; The bridge calls (aggregate-scores) then (assign-ranks) via env.eval(),
;;; then reads the theater-rank and score-total facts from working memory.
;;; ════════════════════════════════════════════════════════════

(deftemplate score-total
  "Total accumulated score for one theater — asserted by aggregate-scores."
  (slot theaterId (type STRING))
  (slot total     (type INTEGER) (default 0))
)

(deftemplate theater-rank
  "Final rank position for one theater — asserted by assign-ranks."
  (slot theaterId (type STRING))
  (slot rank      (type INTEGER))
)

(deffunction aggregate-scores ()
  "Sum all score-contribution facts for each non-discarded theater
   and assert a score-total fact.  Called once after env.run()."
  (do-for-all-facts ((?tf theater-facts)) TRUE
    (bind ?tid ?tf:theaterId)
    ; Skip theaters eliminated by a hard constraint
    (if (not (any-factp ((?d discarded)) (eq ?d:theaterId ?tid)))
      then
        (bind ?total 0)
        (do-for-all-facts ((?sc score-contribution))
          (eq ?sc:theaterId ?tid)
          (bind ?total (+ ?total ?sc:points)))
        (assert (score-total (theaterId ?tid) (total ?total)))))
)

(deffunction assign-ranks ()
  "For every score-total fact, count how many other theaters scored
   strictly higher to determine 1-based rank.  Called after aggregate-scores."
  (do-for-all-facts ((?st score-total)) TRUE
    (bind ?tid   ?st:theaterId)
    (bind ?score ?st:total)
    ; rank = 1 + number of theaters with a strictly higher score
    (bind ?rank 1)
    (do-for-all-facts ((?other score-total))
      (and (neq ?other:theaterId ?tid) (> ?other:total ?score))
      (bind ?rank (+ ?rank 1)))
    (assert (theater-rank (theaterId ?tid) (rank ?rank))))
)
