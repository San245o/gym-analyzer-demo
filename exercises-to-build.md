# 3D exercises to build next

Build these the same way as the last 13 UrbanFitt exercises (`motions/sets/u_urbanfitt.py`). Do batch 1 first, then batch 2.

For each exercise:

- Use the id, name and `machine_label` exactly as written here.
- Start from the "based on" movement and reuse its equipment. "new" means there is nothing close in the library.
- Male and female clip, plus the wrong-form versions, like the other exercises.
- Add it to `data/catalog.json` and `urbanfitt-exercises.json`, with muscles, level and `careful_with`. The levels below are suggestions, so keep the status "needs trainer review".
- "2 second hold" and "slow lowering" must be visible in the timing of the clip.

## Batch 1: machines that have only 1 exercise (26)

| id | Name | machine_label | Based on | Movement | Level |
| --- | --- | --- | --- | --- | --- |
| single-leg-machine-seated-calf-raise | Single-Leg Machine Seated Calf Raise | seated_calf_raise_machine | machine-seated-calf-raise | One foot on the plate, the other foot off it | intermediate |
| machine-seated-calf-raise-with-2-second-hold | Machine Seated Calf Raise with 2 Second Hold | seated_calf_raise_machine | machine-seated-calf-raise | Hold 2 seconds with the heels high | beginner |
| belt-squat-march | Belt Squat March | belt_squat_machine | belt-squat | Stand tall with the belt on, lift one knee at a time | beginner |
| belt-squat-romanian-deadlift | Belt Squat Romanian Deadlift | belt_squat_machine | belt-squat | Knees slightly bent, push the hips back, stand up | intermediate |
| narrow-stance-pendulum-squat | Narrow-Stance Pendulum Squat | pendulum_squat_machine | pendulum-squat-v-squat | Feet close together and lower on the plate | intermediate |
| pendulum-squat-with-2-second-pause | Pendulum Squat with 2 Second Pause | pendulum_squat_machine | pendulum-squat-v-squat | Pause 2 seconds at the bottom | intermediate |
| glute-kickback-machine-with-2-second-hold | Glute Kickback Machine with 2 Second Hold | glute_kickback_machine | glute-kickback-machine | Hold 2 seconds with the leg back | beginner |
| glute-kickback-machine-toes-out | Glute Kickback Machine, Toes Out | glute_kickback_machine | glute-kickback-machine | Working foot turned out, leg goes back and slightly out | beginner |
| single-leg-machine-hip-thrust | Single-Leg Machine Hip Thrust | hip_thrust_machine | machine-hip-thrust | One foot down, the other leg lifted | intermediate |
| machine-hip-thrust-with-2-second-hold | Machine Hip Thrust with 2 Second Hold | hip_thrust_machine | machine-hip-thrust | Hold 2 seconds at the top | beginner |
| single-leg-reverse-hyperextension | Single-Leg Reverse Hyperextension | reverse_hyper_machine | reverse-hyperextension | One leg lifts, the other hangs | intermediate |
| reverse-hyperextension-with-2-second-hold | Reverse Hyperextension with 2 Second Hold | reverse_hyper_machine | reverse-hyperextension | Hold 2 seconds with the legs level with the body | intermediate |
| single-arm-machine-lat-pullover | Single-Arm Machine Lat Pullover | lat_pullover_machine | machine-lat-pullover | One arm works, the other hand rests | intermediate |
| machine-lat-pullover-with-2-second-hold | Machine Lat Pullover with 2 Second Hold | lat_pullover_machine | machine-lat-pullover | Hold 2 seconds with the bar at the hips | beginner |
| air-bike-arms-only | Air Bike, Arms Only | air_bike | assault-bike | Feet on the pegs, arms push and pull | intermediate |
| air-bike-legs-only | Air Bike, Legs Only | air_bike | assault-bike | Hands off the handles, legs pedal | beginner |
| alternating-arm-ski-erg | Alternating-Arm Ski Erg | ski_machine | ski-erg | Pull left and right in turn | intermediate |
| kneeling-ski-erg | Kneeling Ski Erg | ski_machine | ski-erg | Both knees on a mat, pull with both arms | beginner |
| versaclimber-legs-only | VersaClimber, Legs Only | vertical_climber | versaclimber | Hands on the fixed handles, legs step | beginner |
| versaclimber-short-fast-steps | VersaClimber Short Fast Steps | vertical_climber | versaclimber | Small quick steps with arms and legs | intermediate |
| battle-rope-slams | Battle Rope Slams | battle_ropes | battle-ropes | Lift both ropes overhead, slam them down together | intermediate |
| battle-rope-side-to-side-waves | Battle Rope Side-to-Side Waves | battle_ropes | battle-ropes | Both hands swing left and right | beginner |
| foam-roll-quads | Foam Roll Quads | foam_roller | new | Face down on the forearms, roller under the thighs | beginner |
| foam-roll-calves | Foam Roll Calves | foam_roller | new | Sit, roller under the calves, hips lifted | beginner |
| foam-roll-glutes | Foam Roll Glutes | foam_roller | new | Sit on the roller, one ankle over the other knee | beginner |
| foam-roll-upper-back | Foam Roll Upper Back | foam_roller | thoracic-extension-over-foam-roller | Hips lifted, roll from the mid back to the shoulders | beginner |

## Batch 2: machines that have 2 or 3, or lack an easy or real option (30)

| id | Name | machine_label | Based on | Movement | Level |
| --- | --- | --- | --- | --- | --- |
| short-range-ghd-back-extension | Short-Range GHD Back Extension | ghd_machine | ghd-back-extension | Go down only halfway; the GHD has nothing for beginners | beginner |
| sled-treadmill-push | Sled Treadmill Push | sled_treadmill | new | Lean forward, hands on the low handles, drive the belt back | intermediate |
| sled-treadmill-march | Sled Treadmill March | sled_treadmill | new | Upright, hold the handles, slow high steps push the belt | beginner |
| standing-ab-wheel-rollout | Standing Ab Wheel Rollout | ab_roller | kneeling-ab-wheel-rollout | Start on the feet, roll out, come back | advanced |
| machine-crunch-with-twist | Machine Crunch with Twist | ab_crunch_machine | machine-crunch | Turn slightly to one side at the bottom, then the other | intermediate |
| machine-curl-with-slow-lowering | Machine Curl with Slow Lowering | arm_curl | machine-preacher-curl | Lift in 1 second, lower in 3 | beginner |
| machine-tricep-extension-with-slow-lowering | Machine Tricep Extension with Slow Lowering | arm_extension | machine-tricep-extension | Push in 1 second, return in 3 | beginner |
| single-arm-machine-pec-fly | Single-Arm Machine Pec Fly | chest_fly_machine | machine-pec-fly | One arm works, the other hand rests | intermediate |
| single-arm-reverse-pec-deck | Single-Arm Reverse Pec Deck | chest_fly_machine | reverse-pec-deck | One arm opens, the other holds the pad | intermediate |
| backward-elliptical | Backward Elliptical | elliptical | elliptical | Pedal backwards | beginner |
| narrow-stance-hack-squat | Narrow-Stance Hack Squat | hack_squat_machine | machine-hack-squat | Feet close together | intermediate |
| hack-squat-calf-raise | Hack Squat Calf Raise | hack_squat_machine | machine-hack-squat | Legs almost straight, balls of the feet on the plate edge | beginner |
| leaning-forward-machine-hip-abduction | Leaning-Forward Machine Hip Abduction | hip_abduction_adduction_machine | machine-hip-abduction | Upper body leans forward, knees push out | beginner |
| machine-lateral-raise-with-2-second-hold | Machine Lateral Raise with 2 Second Hold | lateral_raises_machine | machine-lateral-raise | Hold 2 seconds at shoulder height | beginner |
| lying-leg-curl-with-slow-lowering | Lying Leg Curl with Slow Lowering | lying_down_leg_curl_machine | lying-leg-curl | Curl in 1 second, lower in 3 | intermediate |
| leaning-forward-seated-leg-curl | Leaning-Forward Seated Leg Curl | seated_leg_curl_machine | seated-leg-curl | Upper body leans forward for a longer stretch | intermediate |
| machine-dip-with-slow-return | Machine Dip with Slow Return | seated_dip_machine | machine-dips | Push down in 1 second, come up in 3 | beginner |
| single-arm-machine-shoulder-press | Single-Arm Machine Shoulder Press | shoulder_press_machine | selectorized-overhead-press-machine | One arm presses, the other hand rests | intermediate |
| neutral-grip-machine-shoulder-press | Neutral-Grip Machine Shoulder Press | shoulder_press_machine | selectorized-overhead-press-machine | Palms face each other | beginner |
| single-leg-machine-standing-calf-raise | Single-Leg Machine Standing Calf Raise | standing_calf_raise_machine | standing-calf-raise-machine | One foot on the step | intermediate |
| wide-grip-chest-supported-t-bar-row | Wide-Grip Chest-Supported T-Bar Row | t_bar_row_machine | chest-supported-t-bar-row | Wide grip, elbows out | beginner |
| backward-sled-drag | Backward Sled Drag | sled | sled-pull | Walk backwards, arms straight, short steps | beginner |
| sled-rope-row | Sled Rope Row | sled | sled-pull | Stand still, pull the sled in hand over hand | intermediate |
| assisted-sissy-squat | Assisted Sissy Squat | sissy_squat_bench | sissy-squat | One hand on a support, go only halfway down | beginner |
| stability-ball-crunch | Stability Ball Crunch | stability_ball | new | Lower back on the ball, feet flat, curl up | beginner |
| stability-ball-plank | Stability Ball Plank | stability_ball | new | Forearms on the ball, body straight, hold | intermediate |
| medicine-ball-slam | Medicine Ball Slam | medicine_ball | new | Ball overhead, slam it to the floor, pick it up | intermediate |
| medicine-ball-russian-twist | Medicine Ball Russian Twist | medicine_ball | dumbbell-russian-twist | Same movement, holding a ball | beginner |
| trap-bar-romanian-deadlift | Trap Bar Romanian Deadlift | trap_bar | trap-bar-deadlift | Knees slightly bent, push the hips back | intermediate |
| decline-bench-twist | Decline Bench Twist | abdominal_bench | decline-sit-up | Lean back halfway, turn left and right | intermediate |

## Batch 0: a machine whose 3D does not look like the real one (3). Build this first.

This needs a **new 3D machine**: a selectorized vertical row, like the Star Trac / Nautilus Inspiration Vertical Row. A seat faces a chest pad on a tall curved post. Two curved arms hinge at the top of the post, above the head, and hang down to grips at chest height on the far side of the pad. A cable runs to a weight stack at the side. No weight plates. The body moves as in `hammer-strength-iso-lateral-row`.

| id | Name | machine_label | Based on | Movement | Level |
| --- | --- | --- | --- | --- | --- |
| machine-vertical-row | Machine Vertical Row | vertical_row_machine | hammer-strength-iso-lateral-row | Chest on the pad, both arms pull the grips back | beginner |
| single-arm-machine-vertical-row | Single-Arm Machine Vertical Row | vertical_row_machine | hammer-strength-single-arm-iso-lateral-row | One arm pulls, the other hand holds its grip still | intermediate |
| wide-grip-machine-vertical-row | Wide-Grip Machine Vertical Row | vertical_row_machine | hammer-strength-iso-lateral-row | Palms down on the wide grips, elbows out | beginner |
