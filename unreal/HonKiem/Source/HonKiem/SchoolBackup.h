#pragma once

#include "CoreMinimal.h"
#include "Sim/SchoolProfile.h"

namespace hk::school
{
// Preview only the Kiếm Đường section. Never load settings, history, leaderboard or local award IDs.
std::optional<Profile> PreviewSchoolBackup(const FString& Portable);
}
