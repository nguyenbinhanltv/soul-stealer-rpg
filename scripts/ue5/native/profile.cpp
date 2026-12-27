#include "SchoolProfile.h"
#include <iostream>

using namespace hk::school;

int main()
{
    if (MigrateV1(-1) || MigrateV1(MaxXp + 1)) return 1;
    int Xp, Best, Bosses;
    Result R;
    while (std::cin >> Xp >> Best >> R.Kills >> Bosses >> R.Wave >> R.Perfects >>
           R.Flanks >> R.Breaks >> R.Cancels >> R.Finishers)
    {
        const auto Saved = MigrateV1(Xp);
        if (!Saved || !Valid(*Saved) || Saved->Xp != Xp || Saved->Active != 0 ||
            !Saved->Effects || Saved->BestWave || Saved->Last || Saved->Presets.size() != 3) return 2;
        Ledger Local{*Saved, 8};
        auto& P = Local.Data;
        P.Active = 1;
        P.BestWave = Best;
        P.Effects = false;
        P.Presets[1].Skills = {"pursuit", "flow"};
        if (P.Presets[0] != Build{} || P.Presets[2] != Build{} || !Valid(P)) return 3;
        P.Presets[2].Skills = {"flow"};
        if (Valid(P) || PrepareAward(Local, 9, R, Bosses)) return 4;
        P.Presets[2] = Build{};
        const Ledger Before = Local;
        R.Gained = 999; // Never trust a supplied award.
        const auto Next = PrepareAward(Local, 9, R, Bosses);
        if (Before != Local || PrepareAward(Local, 10, R, Bosses) || PrepareAward(Local, 0, R, Bosses)) return 5;
        if (!Next)
        {
            std::cout << P.Xp << ' ' << P.BestWave << " 0 0\n";
            continue;
        }
        if (Next != PrepareAward(Local, 9, R, Bosses)) return 6;
        Local = *Next;
        if (PrepareAward(Local, 9, R, Bosses) || PrepareAward(Local, 8, R, Bosses)) return 7;
        if (!P.Last || P.Presets != Before.Data.Presets || P.Active != 1 || P.Effects || !Valid(P)) return 8;
        R.Gained = P.Last->Gained;
        if (*P.Last != R) return 9;
        std::cout << P.Xp << ' ' << P.BestWave << ' ' << R.Gained << " 1\n";
    }
}
