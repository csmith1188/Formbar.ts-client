import {
	Button,
	Col,
	Divider,
	Flex,
	Row,
	Spin,
	Typography,
} from "antd";
const { Text, Title } = Typography;
import { socket } from "@utils/socket";
import { useClassData, useMobileDetect, useUserData } from "@/main";
import PollModal from "@components/PollModal";

type DefaultPoll = {
	id: number;
	prompt: string;
	answers: { answer: string; weight: number; color: string }[];
	weight?: number;
	blind: boolean;
	allowVoteChanges: boolean;
	excludedRespondents: any[];
	indeterminate: any[];
	allowTextResponses: boolean;
	allowMultipleResponses: boolean;
	blindUntilEnded: boolean;
	autoEndTimer: number | null;
	autoEndThreshold: number | null;
	divider?: boolean;
};

const defaultPolls: DefaultPoll[] = [
	{
		id: 1,
		prompt: "Thumbs?",
		answers: [
			{ answer: "Up", weight: 0.9, color: "#00FF00" },
			{ answer: "Wiggle", weight: 1, color: "#00FFFF" },
			{ answer: "Down", weight: 1.1, color: "#FF0000" },
		],
		weight: 1,

		blind: false,
		allowVoteChanges: true,
		excludedRespondents: [],
		indeterminate: [],
		allowTextResponses: false,
		allowMultipleResponses: false,
		blindUntilEnded: false,
		autoEndTimer: null,
		autoEndThreshold: null,
	},
	{
		id: 2,
		prompt: "True or False",
		answers: [
			{ answer: "True", weight: 1, color: "#00FF00" },
			{ answer: "False", weight: 1, color: "#FF0000" },
		],
		weight: 1,

		blind: false,
		allowVoteChanges: true,
		excludedRespondents: [],
		indeterminate: [],
		allowTextResponses: false,
		allowMultipleResponses: false,
		blindUntilEnded: false,
		autoEndTimer: null,
		autoEndThreshold: null,
	},
	{
		id: 3,
		prompt: "Done/Ready?",
		answers: [{ answer: "Yes", weight: 1, color: "#00FF00" }],

		blind: false,
		allowVoteChanges: true,
		excludedRespondents: [],
		indeterminate: [],
		allowTextResponses: false,
		allowMultipleResponses: false,
		blindUntilEnded: false,
		autoEndTimer: null,
		autoEndThreshold: null,
	},
	{
		id: 4,
		prompt: "Multiple Choice",
		answers: [
			{ answer: "A", weight: 1, color: "#FF0000" },
			{ answer: "B", weight: 1, color: "#0000FF" },
			{ answer: "C", weight: 1, color: "#FFFF00" },
			{ answer: "D", weight: 1, color: "#00FF00" },
		],

		blind: false,
		allowVoteChanges: true,
		excludedRespondents: [],
		indeterminate: [],
		allowTextResponses: false,
		allowMultipleResponses: false,
		blindUntilEnded: false,
		autoEndTimer: null,
		autoEndThreshold: null,
		divider: true,
	},
	{
		id: 5,
		prompt: "Describe a...",
		answers: [{ answer: "Submit", weight: 1, color: "#00FF00" }],

		blind: false,
		allowVoteChanges: false,
		excludedRespondents: [],
		indeterminate: [],
		allowTextResponses: true,
		allowMultipleResponses: false,
		blindUntilEnded: false,
		autoEndTimer: null,
		autoEndThreshold: null,
		divider: true
	}
];

import { useTheme } from "@/main";
import { useEffect, useState } from "react";

import { getClassPollTemplates, getPolls } from "@api/classApi";
import { currentUserHasScope } from "@utils/scopeUtils";
import {
	millisecondsToSeconds,
	secondsToMilliseconds,
} from "@utils/GlobalFunctions";
import { useGlobalMessage } from "../providers/GlobalMessageProvider";
import { messageTemplates } from "@utils/messageTemplates";
import CustomPagination from "@components/CustomPagination";

export default function PollsMenu({
	openModalId,
	setOpenModalId,
	onLoadPollIntoEditor,
}: {
	openModalId: number | null;
	setOpenModalId: React.Dispatch<React.SetStateAction<number | null>>;
	onLoadPollIntoEditor: (poll: {
		prompt: string;
		promptMD: string;
		answers: {
			answer: string;
			weight: number;
			color: string;
			isCorrect: boolean;
		}[];
		allowVoteChanges: boolean;
		allowTextResponses: boolean;
		blind: boolean;
		blindUntilEnded: boolean;
		autoEndTimer: number | null;
		autoEndThreshold: number | null;
		allowMultipleResponses: boolean;
	}) => void;
}) {
	const { userData } = useUserData();
	const { classData } = useClassData();
	const { isDark } = useTheme();
	const isMobile = useMobileDetect();

	const [allowVoteChanges, setAllowVoteChanges] = useState<boolean>(false);
	const [allowTextResponses, setAllowTextResponses] =
		useState<boolean>(false);
	const [blind, setBlind] = useState<boolean>(false);
	const [blindUntilEnded, setBlindUntilEnded] = useState<boolean>(false);
	const [allowMultipleResponses, setAllowMultipleResponses] =
		useState<boolean>(false);
	const [autoEndTimer, setAutoEndTimer] = useState<number | null>(null);
	const [autoEndThreshold, setAutoEndThreshold] = useState<number | null>(
		null,
	);
	const [pollPrompt, setPollPrompt] = useState<string>("");
	const [pollAnswers, setPollAnswers] = useState<
		{ answer: string; weight: number; color: string }[]
	>([]);

	// Previous polls pagination state
	const [savedClassPolls, setSavedClassPolls] = useState<any[]>([]);

	const [previousPolls, setPreviousPolls] = useState<any[]>([]);
	const [currentPage, setCurrentPage] = useState(1);
	const [pageSize, setPageSize] = useState(10);
	const [totalPreviousPolls, setTotalPreviousPolls] = useState(0);
	const [isPreviousPollsLoading, setIsPreviousPollsLoading] = useState(false);
	const [openPreviousPollId, setOpenPreviousPollId] = useState<number | null>(
		null,
	);
	const [previousPollPrompt, setPreviousPollPrompt] = useState<string>("");
	const [previousPollPromptMD, setPreviousPollPromptMD] = useState<string>("");
	const [previousPollAnswers, setPreviousPollAnswers] = useState<
		{ answer: string; weight: number; color: string }[]
	>([]);

	const globalMessageAPI = useGlobalMessage();

	const canSeePolls = currentUserHasScope(userData, "class.poll.read");
	const canCreatePolls = currentUserHasScope(userData, "class.poll.create");

	function seedPollEditor(poll: {
		prompt: string;
		promptMD?: string;
		answers: {
			answer: string;
			weight: number;
			color: string;
			isCorrect?: boolean;
		}[];
		allowVoteChanges: boolean;
		allowTextResponses: boolean;
		blind: boolean;
		blindUntilEnded: boolean;
		autoEndTimer: number | null;
		autoEndThreshold: number | null;
		allowMultipleResponses: boolean;
	}) {
		onLoadPollIntoEditor({
			prompt: poll.prompt,
			promptMD: poll.promptMD || '',
			answers: poll.answers.map((answer) => ({
				answer: answer.answer,
				weight: answer.weight ?? 1,
				color: answer.color,
				isCorrect: Boolean(answer.isCorrect),
			})),
			allowVoteChanges: poll.allowVoteChanges,
			allowTextResponses: poll.allowTextResponses,
			blind: poll.blind,
			blindUntilEnded: poll.blindUntilEnded,
			autoEndTimer: secondsToMilliseconds(poll.autoEndTimer),
			autoEndThreshold: poll.autoEndThreshold,
			allowMultipleResponses: poll.allowMultipleResponses,
		});
	}

	function startPoll(id: number) {
		const poll: any = { ...defaultPolls.filter((e) => e.id == id)[0] };
		poll.allowVoteChanges = allowVoteChanges;
		poll.allowTextResponses = allowTextResponses;
		poll.blind = blind;
		poll.blindUntilEnded = blindUntilEnded;
		poll.autoEndTimer = secondsToMilliseconds(autoEndTimer);
		poll.autoEndThreshold = autoEndThreshold;
		poll.allowMultipleResponses = allowMultipleResponses;
		poll.prompt = pollPrompt;
		poll.answers = pollAnswers;

		if (!classData?.isActive) {
			globalMessageAPI.error(messageTemplates.poll_class_inactive_error);
			return;
		}

		socket?.emit("startPoll", poll);
		setOpenModalId(null);
	}

	// The previous polls and saved templates only change when a poll starts,
	// ends or is cleared. The effect depends on those values instead of the
	// classData object, which is replaced for every student response and would
	// otherwise refetch both lists each time.
	const classId = classData?.id;
	const pollStatus = classData?.poll?.status;
	const pollStartTime = classData?.poll?.startTime;

	useEffect(() => {
		if (!classId || !canSeePolls) return;

		setIsPreviousPollsLoading(true);
		const offset = (currentPage - 1) * pageSize;

		getPolls(classId, pageSize, offset)
			.then((data) => {
				if (data.success) {
					const pollsData = Array.isArray(data.data?.polls)
						? data.data.polls
						: Array.isArray(data.data)
							? data.data
							: [];
					const total =
						typeof data.data?.pagination?.total === "number"
							? data.data.pagination.total
							: pollsData.length;
					setPreviousPolls(pollsData);
					setTotalPreviousPolls(total);
				}
			})
			.finally(() => {
				setIsPreviousPollsLoading(false);
			});

		getClassPollTemplates(classId)
			.then((data) => {
				if (data.success) {
					const pollsData = Array.isArray(data.data?.polls)
						? data.data.polls
						: Array.isArray(data.data)
							? data.data
							: [];
					setSavedClassPolls(pollsData);
				}
			})
	}, [
		classId,
		pollStatus,
		pollStartTime,
		canSeePolls,
		currentPage,
		pageSize,
	]);

	return (
		<>
			<Flex
				align="stretch"
				justify="space-between"
				gap={30}
				style={{
					height: "100%",
					minHeight: 0,
					padding: 20,
					paddingBottom: 8,
				}}
				vertical={isMobile}
			>
				<Flex
					vertical
					align="center"
					justify="start"
					style={{
						height: isMobile ? "min-content" : "100%",
						width: isMobile ? "100%" : "300px",
						flexShrink: 0,
					}}
				>
					<Title level={isMobile ? 3 : 2}>Default Polls</Title>
					{[...defaultPolls, ...savedClassPolls].map((poll) => {
						return (
							<>
								<div
									key={poll.id}
									style={{ marginTop: "10px", width: "100%" }}
								>
									<Button
										type="primary"
										style={{
											width: "100%",
											fontSize:
												"clamp(12px, 1.5vw, 16px)",
											overflow: "hidden",
											textOverflow: "ellipsis",
											display: "block",
											whiteSpace: "nowrap",
										}}
										onClick={() => {
											setOpenModalId(poll.id);
											setAllowVoteChanges(
												poll.allowVoteChanges,
											);
											setAllowTextResponses(
												poll.allowTextResponses,
											);
											setBlind(poll.blind);
											setBlindUntilEnded(
												Boolean(
													(poll as any)
														.blindUntilEnded ??
													false,
												),
											);
											setAutoEndTimer(
												millisecondsToSeconds(
													(poll as any)
														.autoEndTimer ?? null,
												),
											);
											setAutoEndThreshold(
												(poll as any)
													.autoEndThreshold ?? null,
											);
											setAllowMultipleResponses(
												poll.allowMultipleResponses,
											);
											setPollPrompt(poll.prompt);
											setPollAnswers(
												poll.answers.map((a: any) => ({
													...a,
												})),
											);
										}}
									>
										<Text strong>{poll.prompt}</Text>
									</Button>
									<PollModal
										open={openModalId === poll.id}
										onCancel={() => setOpenModalId(null)}
										prompt={pollPrompt}
										onPromptChange={setPollPrompt}
										answers={pollAnswers}
										onAnswersChange={setPollAnswers}
										allowVoteChanges={allowVoteChanges}
										onAllowVoteChangesChange={
											setAllowVoteChanges
										}
										allowTextResponses={allowTextResponses}
										onAllowTextResponsesChange={
											setAllowTextResponses
										}
										blind={blind}
										onBlindChange={setBlind}
										blindUntilEnded={blindUntilEnded}
										onBlindUntilEndedChange={
											setBlindUntilEnded
										}
										autoEndTimer={autoEndTimer}
										onAutoEndTimerChange={setAutoEndTimer}
										autoEndThreshold={autoEndThreshold}
										onAutoEndThresholdChange={
											setAutoEndThreshold
										}
										allowMultipleResponses={
											allowMultipleResponses
										}
										onAllowMultipleResponsesChange={
											setAllowMultipleResponses
										}
										footerButton={{
											label: "Start Poll",
											onClick: () => startPoll(poll.id),
										}}
										secondaryFooterButton={
											canCreatePolls
												? {
														label: "Load into Editor",
														onClick: () => {
															seedPollEditor({
																prompt: pollPrompt,
																answers:
																	pollAnswers,
																allowVoteChanges,
																allowTextResponses,
																blind,
																blindUntilEnded,
																autoEndTimer,
																autoEndThreshold,
																allowMultipleResponses,
															});
															setOpenModalId(
																null,
															);
														},
													}
												: undefined
										}
									/>
								</div>
								{poll.divider && (
									<Divider
										style={{
											marginTop: "15px",
											marginBottom: "5px",
										}}
									/>
								)}
							</>
						);
					})}
				</Flex>
				<Flex
					vertical
					align="center"
					justify="start"
					style={{
						height: "100%",
						minHeight: 0,
						flex: 1,
						width: "100%",
						paddingBottom: 20,
						...(isMobile
							? {
									borderTop: `2px solid ${isDark ? "#0002" : "#fff2"}`,
									paddingTop: "20px",
									overflowY: "scroll",
								}
							: {
									borderLeft: `2px solid ${isDark ? "#0002" : "#fff2"}`,
									paddingLeft: "20px",
									paddingRight: "20px",
									overflowY: "scroll",
								}),
					}}
				>
					<Title level={isMobile ? 3 : 2}>Previous Polls</Title>
					{isPreviousPollsLoading ? (
						<Spin style={{ marginTop: "20px" }} />
					) : previousPolls.length === 0 || !canSeePolls ? (
						<Text type="secondary">
							No previous polls available
						</Text>
					) : (
						<>
							<Row gutter={[16, 4]} style={{ width: "100%" }}>
								{previousPolls.map((poll) => {
									return (
										<Col
											key={poll.globalPollId}
											xs={24}
											sm={12}
											lg={8}
										>
											<div
												style={{
													marginTop: "10px",
													width: "100%",
												}}
											>
												<Button
													type="primary"
													style={{
														width: "100%",
														fontSize:
															"clamp(12px, 1.5vw, 16px)",
														overflow: "hidden",
														textOverflow:
															"ellipsis",
														display: "block",
														whiteSpace: "nowrap",
													}}
													onClick={() => {
														setOpenPreviousPollId(
															poll.globalPollId,
														);
														setPreviousPollPrompt(
															poll.prompt,
														);
														setPreviousPollPromptMD(
															poll.promptMD,
														);
														setPreviousPollAnswers(
															poll.responses
																? poll.responses.map(
																		(
																			a: any,
																		) => ({
																			answer:
																				a.answer ||
																				"",
																			weight:
																				a.weight ||
																				1,
																			color:
																				a.color ||
																				"#000000",
																		}),
																	)
																: [],
														);
													}}
												>
													<Text strong>
																		{poll.promptMD || poll.prompt}
													</Text>
												</Button>
												<PollModal
													open={
														openPreviousPollId ===
														poll.globalPollId
													}
													onCancel={() =>
														setOpenPreviousPollId(
															null,
														)
													}
													prompt={previousPollPrompt}
													promptMD={previousPollPromptMD}
													onPromptChange={
														setPreviousPollPrompt
													}
													answers={
														previousPollAnswers
													}
													onAnswersChange={
														setPreviousPollAnswers
													}
													allowVoteChanges={
														allowVoteChanges
													}
													onAllowVoteChangesChange={
														setAllowVoteChanges
													}
													allowTextResponses={
														allowTextResponses
													}
													onAllowTextResponsesChange={
														setAllowTextResponses
													}
													blind={blind}
													onBlindChange={setBlind}
													blindUntilEnded={
														blindUntilEnded
													}
													onBlindUntilEndedChange={
														setBlindUntilEnded
													}
													autoEndTimer={autoEndTimer}
													onAutoEndTimerChange={
														setAutoEndTimer
													}
													autoEndThreshold={
														autoEndThreshold
													}
													onAutoEndThresholdChange={
														setAutoEndThreshold
													}
													allowMultipleResponses={
														allowMultipleResponses
													}
													onAllowMultipleResponsesChange={
														setAllowMultipleResponses
													}
													footerButton={{
														label: "Start Poll",
														onClick: () => {
															const editedPoll = {
																...poll,
																prompt: previousPollPrompt,
																			promptMD: previousPollPromptMD,
																answers:
																	previousPollAnswers,
																allowVoteChanges:
																	allowVoteChanges,
																allowTextResponses:
																	allowTextResponses,
																blind: blind,
																blindUntilEnded:
																	blindUntilEnded,
																autoEndTimer:
																	secondsToMilliseconds(
																		autoEndTimer,
																	),
																autoEndThreshold:
																	autoEndThreshold,
																allowMultipleResponses:
																	allowMultipleResponses,
															};
															socket?.emit(
																"startPoll",
																editedPoll,
															);
															setOpenPreviousPollId(
																null,
															);
														},
													}}
													secondaryFooterButton={
														canCreatePolls
															? {
																	label: "Load into Editor",
																	onClick:
																		() => {
																			seedPollEditor(
																				{
																					prompt: previousPollPrompt,
																					promptMD: previousPollPromptMD,
																					answers:
																						previousPollAnswers,
																					allowVoteChanges,
																					allowTextResponses,
																					blind,
																					blindUntilEnded,
																					autoEndTimer,
																					autoEndThreshold,
																					allowMultipleResponses,
																				},
																			);
																			setOpenPreviousPollId(
																				null,
																			);
																		},
																}
															: undefined
													}
												/>
											</div>
										</Col>
									);
								})}
							</Row>
							{totalPreviousPolls > 0 && (
								<Flex
									style={{
										margin: 0,
										position: "absolute",
										bottom: 8,
									}}
								>
									<CustomPagination
										currentPage={currentPage}
										pageSize={pageSize}
										total={totalPreviousPolls}
										
										onChange={(page, size) => {
											setCurrentPage(page);
											setPageSize(size);
										}}

										style={{ marginTop: "20px" }}

									/>
								</Flex>
							)}
						</>
					)}
				</Flex>
			</Flex>
		</>
	);
}
