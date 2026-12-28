cat <<L | xargs -P 3 -L 1 node tools/generate.mjs
first 1 15 2 3
first 2 15 4 5
solo 3 20 5 6
solo 4 25 7 8
solo 5 25 9 11
pair 6 25 4 6
pair 7 40 7 8
pair 8 40 9 10
pair 9 50 11 12
pair 10 60 13 15
wood 11 25 4 6
wood 12 40 7 9
pairwood 13 60 8 10
wood 14 50 10 12
pairwood 15 80 11 14
kelp 16 30 4 6
kelp 17 40 7 8
kelp 18 60 9 11
kelp 19 80 12 14
trio 20 60 6 8
trio 21 90 9 11
trio 22 110 12 14
trio 23 110 15 18
L
