const Question = require("../models/Question");

const arrayOrEmpty = (path) => ({ $ifNull: [path, []] });

const hasSolutionIn = (items) => ({
	$anyElementTrue: [{
		$map: {
			input: items,
			as: "item",
			in: {
				$and: [
					{ $ne: [{ $ifNull: ["$$item.showExplanation", true] }, false] },
					{
						$or: ["explanation", "explanationImageUrl"].map((field) => ({
							$ne: [{ $trim: { input: { $ifNull: [`$$item.${field}`, ""] } } }, ""],
						})),
					},
				],
			},
		},
	}],
});

const regularSolutionStages = () => [
	{ $set: {
		hasDetailedSolutions: {
			$cond: [
				{ $eq: ["$examType", "pdf"] },
				hasSolutionIn(arrayOrEmpty("$answerKey")),
				{
					$or: [
						hasSolutionIn(arrayOrEmpty("$questionSolutions")),
						{ $anyElementTrue: [{
							$map: {
								input: arrayOrEmpty("$essayQuestions"), as: "essay",
								in: { $gt: [{ $size: arrayOrEmpty("$$essay.steps") }, 0] },
							},
						}] },
					],
				},
			],
		},
	} },
	{ $set: {
		legacySolutionCandidates: {
			$cond: [
				{ $or: ["$hasDetailedSolutions", { $eq: ["$examType", "pdf"] }] },
				[],
				{ $setDifference: [arrayOrEmpty("$questions"), arrayOrEmpty("$questionSolutions.questionId")] },
			],
		},
	} },
	{ $lookup: {
		from: Question.collection.name, localField: "legacySolutionCandidates", foreignField: "_id",
		pipeline: [
			{ $match: { explanation: /\S/ } },
			{ $limit: 1 },
			{ $project: { _id: 1 } },
		],
		as: "legacySolutions",
	} },
	{ $set: { hasDetailedSolutions: { $or: ["$hasDetailedSolutions", { $gt: [{ $size: "$legacySolutions" }, 0] }] } } },
];

const vsatHasDetailedSolutions = () => hasSolutionIn({
	$concatArrays: [
		arrayOrEmpty("$sections.trueFalse"),
		arrayOrEmpty("$sections.matching"),
		arrayOrEmpty("$sections.shortAnswer"),
		{
			$reduce: {
				input: arrayOrEmpty("$sections.mcqGroups"), initialValue: [],
				in: { $concatArrays: ["$$value", arrayOrEmpty("$$this.questions")] },
			},
		},
	],
});

module.exports = { regularSolutionStages, vsatHasDetailedSolutions };
