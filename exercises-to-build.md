# 3D exercises to build next

Build these the same way as the 69 UrbanFitt exercises that are there (`motions/sets/u_urbanfitt.py`).

For each exercise:

- Use the id, name and `machine_label` exactly as written here.
- Start from the "based on" movement and reuse its equipment. "new" means there is nothing close in the library.
- Male and female clip, plus the wrong-form versions, like the other exercises.
- Add it to `data/catalog.json` and `urbanfitt-exercises.json`, with muscles, level and `careful_with`. The levels below are suggestions, so keep the status "needs trainer review".
- "2 second hold" and "slow lowering" must be visible in the timing of the clip.

## To repair (4)

- `stability-ball-plank`: the feet hang about 20 cm above the floor, in both bodies. Turn the body down so the toes touch the floor while the forearms stay on the ball. It is left out of the app until then: add its row to `data/source/machine-to-3d-exercises.csv` again.

- `sissy-squat`, `assisted-sissy-squat`: the clips show no sissy squat bench, but the app suggests them for that bench. Add the bench with its foot pads. The texts in the app already describe the bench.
- `hack-squat-calf-raise`: the knees stay clearly bent. They should be almost straight.

## Missing for a common machine (1)

| id | Name | machine_label | Based on | Movement | Level |
| --- | --- | --- | --- | --- | --- |
| machine-assisted-dip | Machine Assisted Dip | dip_chin_assist_machine | machine-assisted-pull-up | Knees on the pad that pushes up, hands on the dip bars, lower until the elbows are at 90 degrees, press up | beginner |

## Batch 0: a machine whose 3D does not look like the real one (3). Build this first.

This needs a **new 3D machine**: a selectorized vertical row, like the Star Trac / Nautilus Inspiration Vertical Row. A seat faces a chest pad on a tall curved post. Two curved arms hinge at the top of the post, above the head, and hang down to grips at chest height on the far side of the pad. A cable runs to a weight stack at the side. No weight plates. The body moves as in `hammer-strength-iso-lateral-row`.

| id | Name | machine_label | Based on | Movement | Level |
| --- | --- | --- | --- | --- | --- |
| machine-vertical-row | Machine Vertical Row | vertical_row_machine | hammer-strength-iso-lateral-row | Chest on the pad, both arms pull the grips back | beginner |
| single-arm-machine-vertical-row | Single-Arm Machine Vertical Row | vertical_row_machine | hammer-strength-single-arm-iso-lateral-row | One arm pulls, the other hand holds its grip still | intermediate |
| wide-grip-machine-vertical-row | Wide-Grip Machine Vertical Row | vertical_row_machine | hammer-strength-iso-lateral-row | Palms down on the wide grips, elbows out | beginner |
